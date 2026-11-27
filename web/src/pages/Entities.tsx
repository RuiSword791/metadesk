import { useEffect, useState } from 'react'
import { Table, Button, Tag, Modal, Form, Input, Select, Space, Popconfirm, message, Typography } from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { api } from '../api/client'

const { Title } = Typography

const fieldTypes = [
  { value: 'string', label: '单行文本' },
  { value: 'text', label: '多行文本' },
  { value: 'number', label: '数字' },
  { value: 'boolean', label: '布尔' },
  { value: 'date', label: '日期' },
  { value: 'datetime', label: '日期时间' },
  { value: 'enum', label: '枚举' },
  { value: 'reference', label: '关联' },
  { value: 'image', label: '图片' },
  { value: 'file', label: '文件' },
  { value: 'json', label: 'JSON' },
]

export default function Entities() {
  const [list, setList] = useState<any[]>([])
  const [modalOpen, setModalOpen] = useState(false)
  const [form] = Form.useForm()
  const navigate = useNavigate()

  const load = () => api.get('/meta/entities').then(setList).catch(() => {})
  useEffect(() => { load() }, [])

  const create = async () => {
    const values = await form.validateFields()
    try {
      await api.post('/meta/entities', values)
      message.success('实体已创建，接下来添加字段')
      setModalOpen(false)
      form.resetFields()
      load()
    } catch (e: any) {
      message.error(e.message)
    }
  }

  const columns = [
    { title: '名称', dataIndex: 'name', render: (v: string, r: any) => <a onClick={() => navigate(`/entities/${r.id}`)}>{v}</a> },
    { title: '编码', dataIndex: 'code', render: (v: string) => <code>{v}</code> },
    { title: '主键字段', dataIndex: 'title_field' },
    { title: '状态', dataIndex: 'status', render: (v: string) => v === 'published'
      ? <Tag color="green">已发布 v</Tag> : <Tag>草稿</Tag> },
    { title: '版本', dataIndex: 'version', render: (v: number) => v || '—' },
    {
      title: '操作', key: 'action', render: (_: any, r: any) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => navigate(`/entities/${r.id}`)}>设计</Button>
          <Popconfirm title="确定删除该实体？" onConfirm={async () => {
            await api.delete(`/meta/entities/${r.id}`)
            message.success('已删除'); load()
          }}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <div className="page-header">
        <div>
          <Title level={3} style={{ marginBottom: 4 }}>元数据设计</Title>
          <Typography.Text type="secondary">定义实体和字段，系统自动生成 API 与管理界面</Typography.Text>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>新建实体</Button>
      </div>

      <Table rowKey="id" columns={columns} dataSource={list} pagination={false} />

      <Modal title="新建实体" open={modalOpen} onOk={create} onCancel={() => setModalOpen(false)} okText="创建">
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="实体名称" rules={[{ required: true, message: '请输入名称' }]}>
            <Input placeholder="如：设备管理" />
          </Form.Item>
          <Form.Item name="code" label="实体编码" rules={[{ required: true, message: '请输入编码' }]}
            extra="用于 API 路径，如 device 对应 /api/data/device，只能用小写字母、数字、下划线">
            <Input placeholder="如：device" />
          </Form.Item>
          <Form.Item name="title_field" label="标题字段" initialValue="name" extra="列表和下拉中显示的字段">
            <Input />
          </Form.Item>
          <Form.Item name="icon" label="图标" extra="Ant Design 图标名，可选">
            <Input placeholder="如：DesktopOutlined" />
          </Form.Item>
          <Form.Item name="is_tree" label="树形结构" valuePropName="checked" initialValue={false}>
            <Select options={[{ value: false, label: '否' }, { value: true, label: '是' }]} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
