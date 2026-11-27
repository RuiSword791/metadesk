import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Table, Button, Modal, Form, Input, InputNumber, Select, DatePicker, Switch, Space, Popconfirm, message, Typography, Tag } from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { api } from '../api/client'

const { Title, Text } = Typography

export default function DataList() {
  const { code } = useParams()
  const [entity, setEntity] = useState<any>(null)
  const [fields, setFields] = useState<any[]>([])
  const [rows, setRows] = useState<any[]>([])
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<any>(null)
  const [form] = Form.useForm()

  const loadMeta = () => {
    api.get('/meta/entities').then((list: any[]) => {
      const e = list.find((x: any) => x.code === code)
      if (e) {
        api.get(`/meta/entities/${e.id}`).then((d: any) => {
          setEntity(d.entity); setFields(d.fields)
        })
      }
    }).catch(() => {})
  }

  const loadData = () => {
    api.get(`/data/${code}?page=1&size=100`).then((d: any) => setRows(d.list || [])).catch(() => {})
  }

  useEffect(() => { loadMeta(); loadData() }, [code])

  const openModal = (row?: any) => {
    setEditing(row || null)
    form.resetFields()
    if (row) {
      const vals: any = {}
      fields.forEach((f: any) => {
        let v = row[f.code]
        if (f.type === 'date' || f.type === 'datetime') v = v ? dayjs(v) : null
        vals[f.code] = v
      })
      form.setFieldsValue(vals)
    }
    setModalOpen(true)
  }

  const save = async () => {
    const values = await form.validateFields()
    const payload: any = {}
    fields.forEach((f: any) => {
      let v = values[f.code]
      if (f.type === 'date' || f.type === 'datetime') v = v ? v.format('YYYY-MM-DD' + (f.type === 'datetime' ? ' HH:mm:ss' : '')) : null
      payload[f.code] = v
    })
    try {
      if (editing) {
        await api.put(`/data/${code}/${editing.id}`, { payload })
        message.success('已更新')
      } else {
        await api.post(`/data/${code}`, { payload })
        message.success('已创建')
      }
      setModalOpen(false); loadData()
    } catch (e: any) { message.error(e.message) }
  }

  // 根据字段类型渲染表单控件
  const renderField = (f: any) => {
    const common = { placeholder: `请输入${f.name}` }
    switch (f.type) {
      case 'number': case 'integer':
        return <InputNumber style={{ width: '100%' }} placeholder={common.placeholder} />
      case 'boolean':
        return <Switch />
      case 'date': case 'datetime':
        return <DatePicker style={{ width: '100%' }} showTime={f.type === 'datetime'} />
      case 'enum': {
        let opts: string[] = []
        try { opts = JSON.parse(f.options || '{}').values || [] } catch {}
        return <Select allowClear placeholder="请选择" options={opts.map(v => ({ value: v, label: v }))} />
      }
      case 'text': case 'richtext': case 'json':
        return <Input.TextArea rows={3} placeholder={common.placeholder} />
      default:
        return <Input {...common} />
    }
  }

  const columns = [
    ...fields.slice(0, 6).map((f: any) => ({
      title: f.name,
      dataIndex: f.code,
      render: (v: any) => {
        if (v === null || v === undefined || v === '') return <Text type="secondary">—</Text>
        if (typeof v === 'boolean') return v ? <Tag color="green">是</Tag> : <Tag>否</Tag>
        if (typeof v === 'object') return JSON.stringify(v)
        return String(v).length > 30 ? String(v).slice(0, 30) + '…' : String(v)
      },
    })),
    {
      title: '操作', key: 'action', width: 120,
      render: (_: any, r: any) => (
        <Space>
          <Button size="small" type="text" icon={<EditOutlined />} onClick={() => openModal(r)} />
          <Popconfirm title="确定删除？" onConfirm={async () => {
            await api.delete(`/data/${code}/${r.id}`); message.success('已删除'); loadData()
          }}><Button size="small" type="text" danger icon={<DeleteOutlined />} /></Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <div className="page-header">
        <div>
          <Title level={3} style={{ marginBottom: 4 }}>{entity?.name || code}</Title>
          <Text type="secondary">共 {rows.length} 条记录 · 数据由元数据定义自动生成</Text>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => openModal()}>新增记录</Button>
      </div>

      <Table rowKey="id" columns={columns} dataSource={rows} pagination={{ pageSize: 20 }} scroll={{ x: true }} />

      <Modal title={editing ? '编辑记录' : '新增记录'} open={modalOpen} onOk={save} onCancel={() => setModalOpen(false)} okText="保存">
        <Form form={form} layout="vertical" style={{ marginTop: 20 }}>
          {fields.map((f: any) => (
            <Form.Item key={f.code} name={f.code} label={f.name}
              rules={f.required ? [{ required: true, message: `请输入${f.name}` }] : []}
              valuePropName={f.type === 'boolean' ? 'checked' : 'value'}>
              {renderField(f)}
            </Form.Item>
          ))}
        </Form>
      </Modal>
    </div>
  )
}
