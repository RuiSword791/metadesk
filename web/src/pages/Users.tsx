import { useEffect, useState } from 'react'
import {
  Table, Button, Modal, Form, Input, Select, Space, Popconfirm, message,
  Typography, Tag, Card, InputNumber,
} from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined, KeyOutlined } from '@ant-design/icons'
import { api } from '../api/client'

const { Title, Text } = Typography

export default function Users() {
  const [list, setList] = useState<any[]>([])
  const [roles, setRoles] = useState<any[]>([])
  const [deps, setDeps] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [keyword, setKeyword] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<any>(null)
  const [form] = Form.useForm()

  const load = () => {
    api.get(`/admin/users?page=${page}&size=20&q=${encodeURIComponent(keyword)}`)
      .then((d: any) => { setList(d.list || []); setTotal(d.total || 0) }).catch(() => {})
  }
  useEffect(() => {
    load()
    api.get('/admin/roles').then(setRoles).catch(() => {})
    api.get('/admin/departments').then(setDeps).catch(() => {})
  }, [page, keyword])

  const openModal = (u?: any) => {
    setEditing(u || null)
    form.resetFields()
    if (u) {
      form.setFieldsValue({
        ...u,
        role_ids: (u.roles || []).map((r: any) => r.id),
        password: '',
      })
    } else {
      form.setFieldsValue({ status: 1, role_ids: [], dept_id: undefined })
    }
    setModalOpen(true)
  }

  const save = async () => {
    const v = await form.validateFields()
    const payload = {
      username: v.username, nickname: v.nickname, email: v.email,
      phone: v.phone, status: v.status, dept_id: v.dept_id || 0,
      role_ids: v.role_ids || [],
      ...(v.password ? { password: v.password } : {}),
    }
    try {
      if (editing) {
        await api.put(`/admin/users/${editing.id}`, payload)
        message.success('用户已更新')
      } else {
        await api.post('/admin/users', payload)
        message.success('用户已创建')
      }
      setModalOpen(false); load()
    } catch (e: any) { message.error(e.message) }
  }

  const resetPassword = async (u: any) => {
    let pwd = ''
    Modal.confirm({
      title: `重置 ${u.username} 的密码`,
      content: <Input.Password placeholder="新密码（至少 8 位）" onChange={e => { pwd = e.target.value }} />,
      onOk: async () => {
        if (pwd.length < 8) { message.error('密码至少 8 位'); return }
        try {
          await api.put(`/admin/users/${u.id}`, { nickname: u.nickname, email: u.email, phone: u.phone, status: u.status, dept_id: u.dept_id, role_ids: (u.roles || []).map((r: any) => r.id), password: pwd })
          message.success('密码已重置')
        } catch (e: any) { message.error(e.message) }
      },
    })
  }

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '用户名', dataIndex: 'username', render: (v: string) => <Text strong>{v}</Text> },
    { title: '昵称', dataIndex: 'nickname' },
    { title: '邮箱', dataIndex: 'email', render: (v: string) => v || <Text type="secondary">—</Text> },
    {
      title: '角色', dataIndex: 'roles', render: (rs: any[]) =>
        (rs || []).length ? <Space size={2}>{rs.map(r => <Tag key={r.id} color="blue">{r.name}</Tag>)}</Space> : <Text type="secondary">无</Text>,
    },
    {
      title: '状态', dataIndex: 'status', width: 80,
      render: (v: number) => v === 1 ? <Tag color="green">正常</Tag> : <Tag color="red">禁用</Tag>,
    },
    {
      title: '操作', key: 'action', width: 160,
      render: (_: any, r: any) => (
        <Space>
          <Button size="small" type="text" icon={<EditOutlined />} onClick={() => openModal(r)} />
          <Button size="small" type="text" icon={<KeyOutlined />} onClick={() => resetPassword(r)} />
          <Popconfirm title="删除该用户？" onConfirm={async () => {
            try { await api.delete(`/admin/users/${r.id}`); message.success('已删除'); load() }
            catch (e: any) { message.error(e.message) }
          }}><Button size="small" type="text" danger icon={<DeleteOutlined />} /></Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <div className="page-header">
        <div>
          <Title level={3} style={{ marginBottom: 4 }}>用户管理</Title>
          <Text type="secondary">管理平台账号、角色归属与状态</Text>
        </div>
        <Space>
          <Input.Search allowClear placeholder="搜索用户名/昵称" style={{ width: 200 }}
            value={keyword} onChange={e => setKeyword(e.target.value)} onSearch={load} />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openModal()}>新建用户</Button>
        </Space>
      </div>

      <Card size="small">
        <Table rowKey="id" columns={columns} dataSource={list} size="small" scroll={{ x: true }}
          pagination={{ current: page, pageSize: 20, total, onChange: setPage }} />
      </Card>

      <Modal title={editing ? '编辑用户' : '新建用户'} open={modalOpen} onOk={save}
        onCancel={() => setModalOpen(false)} okText="保存" width={520}>
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="username" label="用户名" rules={[{ required: true }]}>
            <Input disabled={!!editing} placeholder="登录用户名" />
          </Form.Item>
          <Form.Item name="password" label={editing ? '密码（留空不改）' : '密码'} rules={editing ? [] : [{ required: true }]} extra="至少 8 位">
            <Input.Password placeholder="至少 8 位" />
          </Form.Item>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Form.Item name="nickname" label="昵称"><Input /></Form.Item>
            <Form.Item name="email" label="邮箱"><Input /></Form.Item>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Form.Item name="phone" label="手机号"><Input /></Form.Item>
            <Form.Item name="dept_id" label="部门">
              <Select allowClear options={deps.map(d => ({ value: d.id, label: d.name }))} />
            </Form.Item>
          </div>
          <Form.Item name="role_ids" label="角色">
            <Select mode="multiple" allowClear options={roles.map(r => ({ value: r.id, label: r.name }))}
              placeholder="选择角色" />
          </Form.Item>
          <Form.Item name="status" label="状态">
            <Select options={[{ value: 1, label: '正常' }, { value: 0, label: '禁用' }]} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
