import { useEffect, useState } from 'react'
import {
  Table, Button, Modal, Form, Input, Space, Popconfirm, message,
  Typography, Tag, Card, Checkbox, Divider,
} from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons'
import { api } from '../api/client'

const { Title, Text, Paragraph } = Typography

// 权限点清单：admin:* 管用户角色，entity:* 管元数据，data:* 管业务数据
const PERMISSION_GROUPS = [
  { group: '系统管理', items: [
    { value: 'admin:*', label: '用户与角色管理（含全部子权限）' },
  ] },
  { group: '元数据', items: [
    { value: 'entity:read', label: '查看实体' },
    { value: 'entity:write', label: '编辑实体与字段' },
    { value: 'entity:publish', label: '发布实体' },
  ] },
  { group: '业务数据', items: [
    { value: 'data:read', label: '查看数据' },
    { value: 'data:write', label: '新增/编辑数据' },
    { value: 'data:delete', label: '删除数据' },
    { value: 'data:export', label: '导入导出' },
  ] },
]

export default function Roles() {
  const [list, setList] = useState<any[]>([])
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<any>(null)
  const [form] = Form.useForm()

  const load = () => { api.get('/admin/roles').then(setList).catch(() => {}) }
  useEffect(() => { load() }, [])

  const openModal = (r?: any) => {
    setEditing(r || null)
    form.resetFields()
    if (r) {
      let perms: string[] = []
      try { perms = JSON.parse(r.permissions || '[]') } catch {}
      form.setFieldsValue({ ...r, perms })
    } else {
      form.setFieldsValue({ perms: ['data:read'] })
    }
    setModalOpen(true)
  }

  const save = async () => {
    const v = await form.validateFields()
    const payload = {
      code: v.code, name: v.name, description: v.description,
      permissions: v.perms || [],
    }
    try {
      if (editing) {
        await api.put(`/admin/roles/${editing.id}`, payload)
        message.success('角色已更新')
      } else {
        await api.post('/admin/roles', payload)
        message.success('角色已创建')
      }
      setModalOpen(false); load()
    } catch (e: any) { message.error(e.message) }
  }

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '角色名称', dataIndex: 'name', render: (v: string) => <Text strong>{v}</Text> },
    { title: '编码', dataIndex: 'code', render: (v: string) => <code>{v}</code> },
    { title: '说明', dataIndex: 'description', render: (v: string) => v || <Text type="secondary">—</Text> },
    {
      title: '权限', dataIndex: 'permissions', render: (v: string) => {
        let perms: string[] = []
        try { perms = JSON.parse(v || '[]') } catch {}
        if (perms.includes('*')) return <Tag color="red">全部权限</Tag>
        return <Space size={2} wrap>{perms.slice(0, 4).map(p => <Tag key={p}>{p}</Tag>)}{perms.length > 4 && <Tag>+{perms.length - 4}</Tag>}</Space>
      },
    },
    {
      title: '操作', key: 'action', width: 100,
      render: (_: any, r: any) => (
        <Space>
          <Button size="small" type="text" icon={<EditOutlined />} onClick={() => openModal(r)} disabled={r.code === 'admin'} />
          {r.code !== 'admin' && (
            <Popconfirm title="删除该角色？" onConfirm={async () => {
              try { await api.delete(`/admin/roles/${r.id}`); message.success('已删除'); load() }
              catch (e: any) { message.error(e.message) }
            }}><Button size="small" type="text" danger icon={<DeleteOutlined />} /></Popconfirm>
          )}
        </Space>
      ),
    },
  ]

  return (
    <div>
      <div className="page-header">
        <div>
          <Title level={3} style={{ marginBottom: 4 }}>角色与权限</Title>
          <Text type="secondary">内置超级管理员拥有全部权限，不可编辑删除</Text>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => openModal()}>新建角色</Button>
      </div>

      <Card size="small">
        <Table rowKey="id" columns={columns} dataSource={list} size="small" pagination={false} />
      </Card>

      <Modal title={editing ? '编辑角色' : '新建角色'} open={modalOpen} onOk={save}
        onCancel={() => setModalOpen(false)} okText="保存" width={560}>
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Form.Item name="name" label="角色名称" rules={[{ required: true }]}><Input /></Form.Item>
            <Form.Item name="code" label="角色编码" rules={[{ required: true }]}>
              <Input disabled={!!editing} placeholder="如：editor" />
            </Form.Item>
          </div>
          <Form.Item name="description" label="说明"><Input /></Form.Item>
          <Divider orientation="left" style={{ margin: '8px 0' }}><Text type="secondary" style={{ fontSize: 12 }}>权限点</Text></Divider>
          <Form.Item name="perms" label="勾选该角色拥有的权限">
            {PERMISSION_GROUPS.map(g => (
              <div key={g.group} style={{ marginBottom: 8 }}>
                <Text type="secondary" style={{ fontSize: 12 }}>{g.group}</Text>
                <Checkbox.Group style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}
                  options={g.items.map(i => ({ value: i.value, label: i.label }))} />
              </div>
            ))}
          </Form.Item>
          <Paragraph type="secondary" style={{ fontSize: 12 }}>
            注：后端目前对 admin:* 接口强制校验；其他权限点已写入 token，前端可用于菜单控制。
          </Paragraph>
        </Form>
      </Modal>
    </div>
  )
}
