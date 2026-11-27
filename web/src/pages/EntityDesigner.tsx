import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Card, Button, Table, Tag, Modal, Form, Input, Select, Space, Popconfirm, message, Typography, Descriptions } from 'antd'
import { PlusOutlined, ArrowLeftOutlined, DeleteOutlined, EditOutlined } from '@ant-design/icons'
import { api } from '../api/client'

const { Title, Text } = Typography

const fieldTypes = [
  { value: 'string', label: '单行文本' }, { value: 'text', label: '多行文本' },
  { value: 'number', label: '数字' }, { value: 'integer', label: '整数' },
  { value: 'boolean', label: '布尔' }, { value: 'date', label: '日期' },
  { value: 'datetime', label: '日期时间' }, { value: 'enum', label: '枚举' },
  { value: 'multiselect', label: '多选' }, { value: 'reference', label: '关联' },
  { value: 'image', label: '图片' }, { value: 'file', label: '文件' },
  { value: 'richtext', label: '富文本' }, { value: 'json', label: 'JSON' },
]

export default function EntityDesigner() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [data, setData] = useState<any>(null)
  const [versions, setVersions] = useState<any[]>([])
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<any>(null)
  const [form] = Form.useForm()

  const load = () => {
    api.get(`/meta/entities/${id}`).then(setData).catch(() => {})
    api.get(`/meta/entities/${id}/versions`).then(setVersions).catch(() => {})
  }
  useEffect(() => { load() }, [id])

  if (!data) return <div>加载中...</div>
  const { entity, fields } = data
  const published = entity.status === 'published'

  const openModal = (f?: any) => {
    setEditing(f || null)
    form.resetFields()
    if (f) {
      let options = {}
      try { options = JSON.parse(f.options || '{}') } catch {}
      form.setFieldsValue({ ...f, ...options, enumValues: (options as any).values?.join(',') })
    }
    setModalOpen(true)
  }

  const saveField = async () => {
    const values = await form.validateFields()
    const payload: any = {
      code: values.code, name: values.name, type: values.type,
      required: !!values.required, sort: values.sort || 0,
      options: values.type === 'enum' ? { values: (values.enumValues || '').split(',').map((s: string) => s.trim()).filter(Boolean) } : {},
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
    { title: '排序', dataIndex: 'sort', width: 70 },
    { title: '字段名称', dataIndex: 'name' },
    { title: '编码', dataIndex: 'code', render: (v: string) => <code>{v}</code> },
    { title: '类型', dataIndex: 'type', render: (v: string) => <Tag color="blue">{fieldTypes.find(t => t.value === v)?.label || v}</Tag> },
    { title: '必填', dataIndex: 'required', render: (v: boolean) => v ? <Tag color="red">是</Tag> : <Text type="secondary">否</Text> },
    {
      title: '操作', key: 'action', width: 120, render: (_: any, r: any) => (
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

      <Modal title={editing ? '编辑字段' : '添加字段'} open={modalOpen} onOk={saveField} onCancel={() => setModalOpen(false)}>
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="字段名称" rules={[{ required: true }]}><Input placeholder="如：设备名称" /></Form.Item>
          <Form.Item name="code" label="字段编码" rules={[{ required: true }]} extra="只能用小写字母、数字、下划线"><Input placeholder="如：name" disabled={!!editing} /></Form.Item>
          <Form.Item name="type" label="字段类型" rules={[{ required: true }]} initialValue="string">
            <Select options={fieldTypes} />
          </Form.Item>
          <Form.Item name="enumValues" label="枚举值" extra="仅枚举类型需要，用逗号分隔，如：active,inactive">
            <Input />
          </Form.Item>
          <Form.Item name="required" label="必填" valuePropName="checked" initialValue={false}>
            <Select options={[{ value: false, label: '否' }, { value: true, label: '是' }]} />
          </Form.Item>
          <Form.Item name="sort" label="排序" initialValue={0}><Input type="number" /></Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
