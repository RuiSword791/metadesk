import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Card, Button, Table, Tag, Modal, Form, Input, Select, Space, Popconfirm, message, Typography, Descriptions, Switch } from 'antd'
import { PlusOutlined, ArrowLeftOutlined, DeleteOutlined, EditOutlined } from '@ant-design/icons'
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
const typesWithRef = ['relation']

export default function EntityDesigner() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [data, setData] = useState<any>(null)
  const [versions, setVersions] = useState<any[]>([])
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<any>(null)
  const [form] = Form.useForm()
  const [formType, setFormType] = useState('string')
  const [allEntities, setAllEntities] = useState<any[]>([])

  const load = () => {
    api.get(`/meta/entities/${id}`).then(setData).catch(() => {})
    api.get(`/meta/entities/${id}/versions`).then(setVersions).catch(() => {})
    api.get('/meta/entities').then((list: any[]) => setAllEntities(list.filter((x: any) => x.status === 'published'))).catch(() => {})
  }
  useEffect(() => { load() }, [id])

  if (!data) return <div>加载中...</div>
  const { entity, fields } = data
  const published = entity.status === 'published'

  const openModal = (f?: any) => {
    setEditing(f || null)
    form.resetFields()
    let options: any = {}
    if (f) {
      try { const o = JSON.parse(f.options || '{}'); options = (o && typeof o === 'object' && !Array.isArray(o)) ? o : {} } catch {}
    }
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

  const columns = [
    { title: '排序', dataIndex: 'sort', width: 60 },
    { title: '字段名称', dataIndex: 'name' },
    { title: '编码', dataIndex: 'code', render: (v: string) => <code>{v}</code> },
    { title: '类型', dataIndex: 'type', render: (v: string) => <Tag color="blue">{fieldTypes.find(t => t.value === v)?.label || v}</Tag> },
    { title: '必填', dataIndex: 'required', render: (v: boolean) => v ? <Tag color="red">是</Tag> : <Text type="secondary">否</Text> },
    {
      title: '展示', key: 'display', render: (_: any, r: any) => {
        let o: any = {}; try { const x = JSON.parse(r.options || '{}'); o = (x && typeof x === 'object' && !Array.isArray(x)) ? x : {} } catch {}
        return <Space size={4} wrap>
          {o.show_in_list !== false && <Tag>列表</Tag>}
          {o.show_in_form !== false && <Tag>表单</Tag>}
          {o.unique && <Tag color="orange">唯一</Tag>}
          {(r.type === 'relation' || r.type === 'reference') && <Tag color="purple">→ {allEntities.find((e: any) => e.code === o.ref_entity)?.name || o.ref_entity || '未配置'}{o.multiple ? ' (多)' : ''}</Tag>}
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

      <Card title="基本信息" style={{ marginBottom: 16 }}>
        <Descriptions column={3} size="small" items={[
          { key: 'code', label: '实体编码', children: <code>{entity.code}</code> },
          { key: 'title', label: '标题字段', children: entity.title_field },
          { key: 'tree', label: '树形结构', children: entity.is_tree ? '是' : '否' },
          { key: 'fields', label: '字段数', children: fields.length },
          { key: 'version', label: '当前版本', children: `v${entity.version}` },
          { key: 'status', label: '状态', children: entity.status },
        ]} />
      </Card>

      <Card title="字段定义" extra={<Button size="small" type="primary" icon={<PlusOutlined />} onClick={() => openModal()} disabled={published}>添加字段</Button>}>
        {published && <div className="hint" style={{ marginBottom: 12 }}>已发布的实体不能直接改字段，请先「撤销发布」。</div>}
        <Table rowKey="id" columns={columns} dataSource={fields} pagination={false} size="small" />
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
            </div>
          )}
          {(typesWithRange.includes(formType)) && (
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
