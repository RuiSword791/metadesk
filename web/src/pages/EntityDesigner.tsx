import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  Card, Button, Table, Tag, Modal, Form, Input, Select, Space, Popconfirm, message,
  Typography, Descriptions, Switch, Tabs, Checkbox, InputNumber,
} from 'antd'
import {
  PlusOutlined, ArrowLeftOutlined, DeleteOutlined, EditOutlined,
  ArrowUpOutlined, ArrowDownOutlined,
} from '@ant-design/icons'
import { api } from '../api/client'

const { Title, Text } = Typography

const fieldTypes = [
  { value: 'string', label: '单行文本' }, { value: 'text', label: '多行文本' },
  { value: 'number', label: '数字' }, { value: 'integer', label: '整数' },
  { value: 'boolean', label: '布尔' }, { value: 'date', label: '日期' },
  { value: 'datetime', label: '日期时间' }, { value: 'enum', label: '枚举' },
  { value: 'multiselect', label: '多选' }, { value: 'email', label: '邮箱' },
  { value: 'url', label: 'URL' }, { value: 'relation', label: '关联记录' },
  { value: 'image', label: '图片' }, { value: 'file', label: '文件' },
  { value: 'richtext', label: '富文本' }, { value: 'json', label: 'JSON' },
]

const typesWithOptions = ['enum', 'multiselect']
const typesWithRange = ['number', 'integer']
const typesWithLength = ['string', 'text']
const typesWithRef = ['relation', 'reference']

const deleteStrategies = [
  { value: 'keep', label: '保留编号', desc: '删除后引用方显示 #编号（默认）' },
  { value: 'set_null', label: '清空引用', desc: '删除后自动清掉引用方的值' },
  { value: 'restrict', label: '禁止删除', desc: '有关联引用时拒绝删除' },
  { value: 'cascade', label: '一起删除', desc: '把引用方记录一并删除（谨慎）' },
]

type FormGroup = { title: string; columns: number; fields: string[] }
type ViewConfig = { list_columns: string[]; form_groups: FormGroup[] }

function parseOptions(s: string | undefined) {
  try { const o = JSON.parse(s || '{}'); return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {} } catch { return {} }
}

export default function EntityDesigner() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [data, setData] = useState<any>(null)
  const [versions, setVersions] = useState<any[]>([])
  const [allEntities, setAllEntities] = useState<any[]>([])
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<any>(null)
  const [form] = Form.useForm()
  const [formType, setFormType] = useState('string')
  const [activeTab, setActiveTab] = useState('fields')
  // 视图配置
  const [view, setView] = useState<ViewConfig>({ list_columns: [], form_groups: [] })
  const [viewSaving, setViewSaving] = useState(false)

  const load = () => {
    api.get(`/meta/entities/${id}`).then(setData).catch(() => {})
    api.get(`/meta/entities/${id}/versions`).then(setVersions).catch(() => {})
    api.get('/meta/entities').then((list: any[]) => setAllEntities(list.filter((x: any) => x.status === 'published'))).catch(() => {})
    api.get(`/meta/entities/${id}/view`).then((v: any) => {
      setView({
        list_columns: Array.isArray(v?.list_columns) ? v.list_columns : [],
        form_groups: Array.isArray(v?.form_groups) ? v.form_groups : [],
      })
    }).catch(() => {})
  }
  useEffect(() => { load() }, [id])

  if (!data) return <div>加载中...</div>
  const { entity, fields } = data
  const published = entity.status === 'published'

  const openModal = (f?: any) => {
    setEditing(f || null)
    form.resetFields()
    const options = f ? parseOptions(f.options) : {}
    setFormType(f?.type || 'string')
    form.setFieldsValue({
      ...f,
      ...options,
      enumValues: (options.values || []).map((v: any) => typeof v === 'string' ? v : v.value).join(','),
      showInList: options.show_in_list !== false,
      showInForm: options.show_in_form !== false,
      unique: !!options.unique,
      readonly: !!options.readonly,
      min: options.min, max: options.max,
      min_length: options.min_length, max_length: options.max_length,
      pattern: options.pattern, format: options.format,
      placeholder: options.placeholder, help: options.help,
      ref_entity: options.ref_entity, ref_title: options.ref_title,
      ref_multiple: !!options.multiple,
      on_delete: options.on_delete || 'keep',
    })
    setModalOpen(true)
  }

  const saveField = async () => {
    const values = await form.validateFields()
    const options: any = {
      show_in_list: !!values.showInList,
      show_in_form: !!values.showInForm,
      unique: !!values.unique,
      readonly: !!values.readonly,
    }
    if (typesWithOptions.includes(values.type)) {
      options.values = (values.enumValues || '').split(',').map((s: string) => s.trim()).filter(Boolean)
    }
    if (typesWithRange.includes(values.type)) {
      if (values.min !== undefined && values.min !== null) options.min = Number(values.min)
      if (values.max !== undefined && values.max !== null) options.max = Number(values.max)
    }
    if (typesWithLength.includes(values.type)) {
      if (values.min_length !== undefined && values.min_length !== null) options.min_length = Number(values.min_length)
      if (values.max_length !== undefined && values.max_length !== null) options.max_length = Number(values.max_length)
      if (values.pattern) options.pattern = values.pattern
      if (values.format) options.format = values.format
    }
    if (typesWithRef.includes(values.type)) {
      if (!values.ref_entity) { message.warning('请选择关联实体'); return }
      options.ref_entity = values.ref_entity
      if (values.ref_title) options.ref_title = values.ref_title
      options.multiple = !!values.ref_multiple
      options.on_delete = values.on_delete || 'keep'
    }
    if (values.placeholder) options.placeholder = values.placeholder
    if (values.help) options.help = values.help

    const payload: any = {
      code: values.code, name: values.name, type: values.type,
      required: !!values.required, sort: values.sort || 0,
      options,
    }
    try {
      if (editing) {
        await api.put(`/meta/entities/${id}/fields/${editing.id}`, payload)
        message.success('字段已更新')
      } else {
        await api.post(`/meta/entities/${id}/fields`, payload)
        message.success('字段已添加')
      }
      setModalOpen(false)
      load()
    } catch (e: any) {
      message.error(e.message)
    }
  }

  const publish = async () => {
    if (fields.length === 0) { message.warning('请先添加字段'); return }
    try {
      const r: any = await api.post(`/meta/entities/${id}/publish`)
      message.success(`发布成功，版本 v${r.version}`)
      load()
    } catch (e: any) { message.error(e.message) }
  }

  // ---- 视图配置编辑 ----
  const allFieldCodes = fields.map((f: any) => f.code)
  const fieldName = (code: string) => fields.find((f: any) => f.code === code)?.name || code

  const moveInArray = (arr: string[], idx: number, dir: number) => {
    const j = idx + dir
    if (j < 0 || j >= arr.length) return arr
    const copy = [...arr]; [copy[idx], copy[j]] = [copy[j], copy[idx]]
    return copy
  }
  const toggleListCol = (code: string, checked: boolean) => {
    setView(v => ({ ...v, list_columns: checked
      ? [...v.list_columns, code]
      : v.list_columns.filter(c => c !== code) }))
  }
  const moveListCol = (idx: number, dir: number) => {
    setView(v => ({ ...v, list_columns: moveInArray(v.list_columns, idx, dir) }))
  }
  const setGroupFields = (gi: number, fields2: string[]) => {
    setView(v => ({ ...v, form_groups: v.form_groups.map((g, i) => i === gi ? { ...g, fields: fields2 } : g) }))
  }
  const moveGroupField = (gi: number, idx: number, dir: number) => {
    setView(v => ({ ...v, form_groups: v.form_groups.map((g, i) => i === gi ? { ...g, fields: moveInArray(g.fields, idx, dir) } : g) }))
  }
  const saveView = async () => {
    setViewSaving(true)
    try {
      await api.put(`/meta/entities/${id}/view`, view)
      message.success('视图配置已保存')
    } catch (e: any) { message.error(e.message) }
    finally { setViewSaving(false) }
  }
  // 未归入任何分组的字段
  const groupedCodes = new Set(view.form_groups.flatMap(g => g.fields))

  const fieldColumns = [
    { title: '排序', dataIndex: 'sort', width: 60 },
    { title: '字段名称', dataIndex: 'name' },
    { title: '编码', dataIndex: 'code', render: (v: string) => <code>{v}</code> },
    { title: '类型', dataIndex: 'type', render: (v: string) => <Tag color="blue">{fieldTypes.find(t => t.value === v)?.label || v}</Tag> },
    { title: '必填', dataIndex: 'required', render: (v: boolean) => v ? <Tag color="red">是</Tag> : <Text type="secondary">否</Text> },
    {
      title: '展示', key: 'display', render: (_: any, r: any) => {
        const o = parseOptions(r.options)
        return <Space size={4} wrap>
          {o.show_in_list !== false && <Tag>列表</Tag>}
          {o.show_in_form !== false && <Tag>表单</Tag>}
          {o.unique && <Tag color="orange">唯一</Tag>}
          {typesWithRef.includes(r.type) && <Tag color="purple">→ {allEntities.find((e: any) => e.code === o.ref_entity)?.name || o.ref_entity || '未配置'}{o.multiple ? ' (多)' : ''}{o.on_delete && o.on_delete !== 'keep' ? ` · ${deleteStrategies.find(s => s.value === o.on_delete)?.label || ''}` : ''}</Tag>}
        </Space>
      },
    },
    {
      title: '操作', key: 'action', width: 100, render: (_: any, r: any) => (
        <Space>
          <Button size="small" type="text" icon={<EditOutlined />} onClick={() => openModal(r)} />
          <Popconfirm title="删除字段？" onConfirm={async () => {
            await api.delete(`/meta/entities/${id}/fields/${r.id}`); message.success('已删除'); load()
          }}><Button size="small" type="text" danger icon={<DeleteOutlined />} /></Popconfirm>
        </Space>
      ),
    },
  ]

  const fieldsTab = (
    <>
      {published && <div className="hint" style={{ marginBottom: 12 }}>已发布的实体不能直接改字段，请先「撤销发布」。</div>}
      <Table rowKey="id" columns={fieldColumns} dataSource={fields} pagination={false} size="small" />
    </>
  )

  const viewTab = (
    <div style={{ maxWidth: 760 }}>
      <AlertInfo text="在这里决定列表显示哪些列、顺序如何，以及新增/编辑表单的分组布局。保存后对所有人立即生效。" />
      <Card title="列表列" size="small" style={{ marginBottom: 16 }} extra={<Text type="secondary">勾选要显示的字段，用箭头调整顺序</Text>}>
        {fields.length === 0 ? <Text type="secondary">请先添加字段</Text> : (
          <div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              {fields.map((f: any) => (
                <Checkbox key={f.code} checked={view.list_columns.includes(f.code)}
                  onChange={e => toggleListCol(f.code, e.target.checked)}>
                  {f.name} <Text type="secondary">({f.code})</Text>
                </Checkbox>
              ))}
            </div>
            <div style={{ borderTop: '1px solid #f0f0f0', paddingTop: 10 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>当前顺序：</Text>
              <Space size={4} wrap style={{ marginTop: 6 }}>
                {view.list_columns.length === 0 && <Text type="secondary">未设置（默认按字段顺序）</Text>}
                {view.list_columns.map((code, idx) => (
                  <Tag key={code} color="blue" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    {fieldName(code)}
                    <Button size="small" type="link" icon={<ArrowUpOutlined />} disabled={idx === 0} onClick={() => moveListCol(idx, -1)} style={{ color: '#1677ff', padding: 0 }} />
                    <Button size="small" type="link" icon={<ArrowDownOutlined />} disabled={idx === view.list_columns.length - 1} onClick={() => moveListCol(idx, 1)} style={{ color: '#1677ff', padding: 0 }} />
                  </Tag>
                ))}
              </Space>
            </div>
          </div>
        )}
      </Card>

      <Card title="表单分组" size="small" extra={
        <Button size="small" icon={<PlusOutlined />} onClick={() => setView(v => ({ ...v, form_groups: [...v.form_groups, { title: `分组 ${v.form_groups.length + 1}`, columns: 2, fields: [] }] }))}>添加分组</Button>
      }>
        {view.form_groups.length === 0 && <AlertInfo text="没有分组时，表单按字段顺序自动排列。加分组可以把相关字段放一起、分栏显示。" />}
        {view.form_groups.map((g, gi) => (
          <div key={gi} style={{ border: '1px solid #f0f0f0', borderRadius: 6, padding: 12, marginBottom: 12 }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 10 }}>
              <Input value={g.title} onChange={e => setView(v => ({ ...v, form_groups: v.form_groups.map((x, i) => i === gi ? { ...x, title: e.target.value } : x) }))} placeholder="分组标题" style={{ maxWidth: 240 }} />
              <span>每行</span>
              <InputNumber min={1} max={4} value={g.columns} onChange={val => setView(v => ({ ...v, form_groups: v.form_groups.map((x, i) => i === gi ? { ...x, columns: val || 1 } : x) }))} style={{ width: 70 }} />
              <span>列</span>
              <Button size="small" type="text" danger icon={<DeleteOutlined />} onClick={() => setView(v => ({ ...v, form_groups: v.form_groups.filter((_, i) => i !== gi) }))} />
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
              {fields.filter((f: any) => !groupedCodes.has(f.code) || g.fields.includes(f.code)).map((f: any) => (
                <Checkbox key={f.code} checked={g.fields.includes(f.code)} onChange={e => {
                  setGroupFields(gi, e.target.checked ? [...g.fields, f.code] : g.fields.filter(c => c !== f.code))
                }}>{f.name}</Checkbox>
              ))}
            </div>
            <div>
              <Text type="secondary" style={{ fontSize: 12 }}>字段顺序：</Text>
              <Space size={4} wrap style={{ marginTop: 6 }}>
                {g.fields.length === 0 && <Text type="secondary">未选择</Text>}
                {g.fields.map((code, idx) => (
                  <Tag key={code} color="green" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    {fieldName(code)}
                    <Button size="small" type="link" icon={<ArrowUpOutlined />} disabled={idx === 0} onClick={() => moveGroupField(gi, idx, -1)} style={{ color: '#52c41a', padding: 0 }} />
                    <Button size="small" type="link" icon={<ArrowDownOutlined />} disabled={idx === g.fields.length - 1} onClick={() => moveGroupField(gi, idx, 1)} style={{ color: '#52c41a', padding: 0 }} />
                  </Tag>
                ))}
              </Space>
            </div>
          </div>
        ))}
      </Card>
      <Button type="primary" onClick={saveView} loading={viewSaving} style={{ marginTop: 12 }}>保存视图配置</Button>
    </div>
  )

  return (
    <div>
      <div className="page-header">
        <div>
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/entities')} style={{ marginBottom: 8 }}>返回</Button><br />
          <Title level={3} style={{ marginBottom: 4 }}>{entity.name} <Tag color={published ? 'green' : 'default'}>{published ? `已发布 v${entity.version}` : '草稿'}</Tag></Title>
          <Text type="secondary">编码：{entity.code}</Text>
        </div>
        <Space>
          {published && <Button onClick={async () => { await api.post(`/meta/entities/${id}/unpublish`); message.success('已撤销发布'); load() }}>撤销发布</Button>}
          <Button type="primary" onClick={publish} disabled={fields.length === 0}>发布</Button>
        </Space>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Descriptions column={3} size="small" items={[
          { key: 'code', label: '实体编码', children: <code>{entity.code}</code> },
          { key: 'title', label: '标题字段', children: entity.title_field },
          { key: 'tree', label: '树形结构', children: entity.is_tree ? '是' : '否' },
          { key: 'fields', label: '字段数', children: fields.length },
          { key: 'version', label: '当前版本', children: `v${entity.version}` },
          { key: 'status', label: '状态', children: entity.status },
        ]} />
      </Card>

      <Card>
        <Tabs activeKey={activeTab} onChange={setActiveTab}
          tabBarExtraContent={activeTab === 'fields' ? (
            <Button size="small" type="primary" icon={<PlusOutlined />} onClick={() => openModal()} disabled={published}>添加字段</Button>
          ) : undefined}
          items={[
            { key: 'fields', label: '字段定义', children: fieldsTab },
            { key: 'view', label: '视图配置', children: viewTab },
          ]} />
      </Card>

      {versions.length > 0 && (
        <Card title="版本历史" style={{ marginTop: 16 }}>
          <Space wrap>
            {versions.map((v: any) => (
              <Button key={v.id} size="small" onClick={async () => {
                await api.post(`/meta/entities/${id}/rollback`, { version: v.version })
                message.success(`已回滚到 v${v.version}`); load()
              }}>v{v.version} · {new Date(v.created_at).toLocaleString()}</Button>
            ))}
          </Space>
        </Card>
      )}

      <Modal title={editing ? '编辑字段' : '添加字段'} open={modalOpen} onOk={saveField} onCancel={() => setModalOpen(false)} width={560}>
        <Form form={form} layout="vertical">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Form.Item name="name" label="字段名称" rules={[{ required: true }]}><Input placeholder="如：设备名称" /></Form.Item>
            <Form.Item name="code" label="字段编码" rules={[{ required: true }]} extra="小写字母、数字、下划线"><Input placeholder="如：name" disabled={!!editing} /></Form.Item>
          </div>
          <Form.Item name="type" label="字段类型" rules={[{ required: true }]} initialValue="string">
            <Select options={fieldTypes} onChange={setFormType} />
          </Form.Item>
          <Form.Item name="enumValues" label="枚举值" extra="枚举/多选专用，用逗号分隔">
            <Input placeholder="active,inactive" disabled={!typesWithOptions.includes(formType)} />
          </Form.Item>
          {typesWithRef.includes(formType) && (
            <div style={{ background: '#f7f7fa', padding: 12, borderRadius: 6, marginBottom: 12 }}>
              <div style={{ fontWeight: 600, marginBottom: 8, color: '#555' }}>关联设置</div>
              <Form.Item name="ref_entity" label="关联到实体" rules={[{ required: true, message: '请选择关联实体' }]} extra="只允许关联已发布的实体">
                <Select placeholder="选择一个实体" options={allEntities.map((e: any) => ({ value: e.code, label: `${e.name} (${e.code})` }))} />
              </Form.Item>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 12, alignItems: 'center' }}>
                <Form.Item name="ref_title" label="显示字段" extra="留空则用该实体的标题字段">
                  <Input placeholder="如：name" />
                </Form.Item>
                <Form.Item name="ref_multiple" label="可多选" valuePropName="checked">
                  <Switch />
                </Form.Item>
              </div>
              <Form.Item name="on_delete" label="关联记录被删除时" extra="决定目标记录删掉后，引用它的这条数据怎么办">
                <Select options={deleteStrategies.map(s => ({ value: s.value, label: `${s.label} — ${s.desc}` }))} />
              </Form.Item>
            </div>
          )}
          {typesWithRange.includes(formType) && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Form.Item name="min" label="最小值"><Input type="number" placeholder="不限" /></Form.Item>
              <Form.Item name="max" label="最大值"><Input type="number" placeholder="不限" /></Form.Item>
            </div>
          )}
          {typesWithLength.includes(formType) && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
              <Form.Item name="min_length" label="最短"><Input type="number" placeholder="不限" /></Form.Item>
              <Form.Item name="max_length" label="最长"><Input type="number" placeholder="不限" /></Form.Item>
              <Form.Item name="format" label="格式">
                <Select allowClear options={[{ value: 'email', label: '邮箱' }, { value: 'url', label: 'URL' }, { value: 'date', label: '日期' }, { value: 'datetime', label: '日期时间' }]} />
              </Form.Item>
            </div>
          )}
          {typesWithLength.includes(formType) && (
            <Form.Item name="pattern" label="正则校验" extra="选填，符合该正则才能保存">
              <Input placeholder="^[A-Za-z0-9_]+$" />
            </Form.Item>
          )}
          <Form.Item name="placeholder" label="输入提示"><Input placeholder="显示在输入框里的占位文字" /></Form.Item>
          <Form.Item name="help" label="帮助说明"><Input placeholder="显示在表单字段下方的说明" /></Form.Item>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
            <Form.Item name="required" label="必填" valuePropName="checked"><Switch /></Form.Item>
            <Form.Item name="unique" label="唯一" valuePropName="checked"><Switch /></Form.Item>
            <Form.Item name="showInList" label="列表显示" valuePropName="checked"><Switch /></Form.Item>
            <Form.Item name="showInForm" label="表单显示" valuePropName="checked"><Switch /></Form.Item>
          </div>
          <Form.Item name="sort" label="排序" initialValue={0}><Input type="number" /></Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

function AlertInfo({ text }: { text: string }) {
  return <div style={{ background: '#e6f4ff', color: '#1677ff', padding: '8px 12px', borderRadius: 6, marginBottom: 12, fontSize: 13 }}>{text}</div>
}
