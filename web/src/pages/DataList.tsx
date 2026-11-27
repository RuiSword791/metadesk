import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  Table, Button, Modal, Form, Input, InputNumber, Select, DatePicker, Switch,
  Space, Popconfirm, message, Typography, Tag, Card, Upload, Alert,
} from 'antd'
import {
  PlusOutlined, EditOutlined, DeleteOutlined, SearchOutlined, DownloadOutlined,
  UploadOutlined, ReloadOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { api } from '../api/client'

const { Title, Text } = Typography

function parseOptions(f: any) {
  try { return JSON.parse(f.options || '{}') } catch { return {} }
}

export default function DataList() {
  const { code } = useParams()
  const [entity, setEntity] = useState<any>(null)
  const [fields, setFields] = useState<any[]>([])
  const [rows, setRows] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(20)
  const [keyword, setKeyword] = useState('')
  const [filters, setFilters] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<any>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [importText, setImportText] = useState('')
  const [importResult, setImportResult] = useState<any>(null)
  const [selected, setSelected] = useState<number[]>([])
  const [form] = Form.useForm()

  const loadMeta = () => {
    api.get('/meta/entities').then((list: any[]) => {
      const e = list.find((x: any) => x.code === code)
      if (e) api.get(`/meta/entities/${e.id}`).then((d: any) => {
        setEntity(d.entity); setFields(d.fields)
      })
    }).catch(() => {})
  }

  const loadData = () => {
    setLoading(true)
    const params = new URLSearchParams({ page: String(page), size: String(size) })
    if (keyword) params.set('q', keyword)
    Object.entries(filters).forEach(([k, v]) => { if (v) params.set(`filter.${k}`, v) })
    api.get(`/data/${code}?${params}`).then((d: any) => {
      setRows(d.list || []); setTotal(d.total || 0)
    }).catch(() => {}).finally(() => setLoading(false))
  }

  useEffect(() => { setPage(1); setKeyword(''); setFilters({}); loadMeta(); loadData() }, [code])
  useEffect(() => { loadData() }, [page, size, keyword, filters])

  const searchableFields = fields.filter((f: any) =>
    ['string', 'text', 'enum', 'number', 'integer'].includes(f.type) && parseOptions(f).show_in_list !== false)

  const openModal = (row?: any) => {
    setEditing(row || null)
    form.resetFields()
    if (row) {
      const vals: any = {}
      fields.forEach((f: any) => {
        let v = row[f.code]
        if ((f.type === 'date' || f.type === 'datetime') && v) v = dayjs(v)
        vals[f.code] = v
      })
      form.setFieldsValue(vals)
    } else {
      const defaults: any = {}
      fields.forEach((f: any) => {
        const o = parseOptions(f)
        if (o.values && f.type === 'enum' && o.values.length) defaults[f.code] = o.values[0]
        if (f.type === 'boolean') defaults[f.code] = false
      })
      form.setFieldsValue(defaults)
    }
    setModalOpen(true)
  }

  const save = async () => {
    const values = await form.validateFields()
    const payload: any = {}
    fields.forEach((f: any) => {
      if (parseOptions(f).readonly) return
      let v = values[f.code]
      if (f.type === 'date' || f.type === 'datetime') {
        v = v ? v.format('YYYY-MM-DD' + (f.type === 'datetime' ? ' HH:mm:ss' : '')) : null
      }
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

  const renderField = (f: any) => {
    const o = parseOptions(f)
    const placeholder = o.placeholder || `请输入${f.name}`
    if (o.readonly) return <Input disabled placeholder={placeholder} />
    switch (f.type) {
      case 'number': case 'integer':
        return <InputNumber style={{ width: '100%' }} placeholder={placeholder} />
      case 'boolean':
        return <Switch />
      case 'date': case 'datetime':
        return <DatePicker style={{ width: '100%' }} showTime={f.type === 'datetime'} />
      case 'enum': case 'multiselect': {
        const opts = (o.values || []).map((v: any) => typeof v === 'string' ? { value: v, label: v } : { value: v.value, label: v.label || v.value })
        if (f.type === 'multiselect') return <Select mode="multiple" allowClear placeholder="请选择" options={opts} />
        return <Select allowClear placeholder="请选择" options={opts} />
      }
      case 'email':
        return <Input type="email" placeholder={placeholder} />
      case 'url':
        return <Input type="url" placeholder={placeholder} />
      case 'text': case 'richtext': case 'json':
        return <Input.TextArea rows={3} placeholder={placeholder} />
      default:
        return <Input placeholder={placeholder} />
    }
  }

  const renderCell = (v: any, f: any) => {
    if (v === null || v === undefined || v === '') return <Text type="secondary">—</Text>
    if (typeof v === 'boolean') return v ? <Tag color="green">是</Tag> : <Tag>否</Tag>
    if (f?.type === 'enum') {
      const o = parseOptions(f)
      const matched = (o.values || []).find((x: any) => (typeof x === 'string' ? x : x.value) === String(v))
      const label = matched ? (typeof matched === 'string' ? matched : (matched.label || matched.value)) : String(v)
      return <Tag color="blue">{label}</Tag>
    }
    if (Array.isArray(v)) return <Space size={2}>{v.map((x, i) => <Tag key={i}>{String(x)}</Tag>)}</Space>
    if (typeof v === 'object') return <Text code>{JSON.stringify(v)}</Text>
    const s = String(v)
    return s.length > 40 ? s.slice(0, 40) + '…' : s
  }

  const listFields = fields.filter((f: any) => parseOptions(f).show_in_list !== false).slice(0, 10)
  const columns: any[] = [
    {
      title: 'ID', dataIndex: 'id', width: 70,
      render: (v: any) => <Text type="secondary">#{v}</Text>,
    },
    ...listFields.map((f: any) => ({
      title: f.name,
      dataIndex: f.code,
      sorter: false,
      render: (v: any) => renderCell(v, f),
    })),
    {
      title: '操作', key: 'action', width: 100,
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

  const batchDelete = async () => {
    if (!selected.length) { message.warning('请先选择记录'); return }
    try {
      const r: any = await api.delete(`/data/${code}/batch`, { ids: selected })
      message.success(`已删除 ${r.deleted} 条`)
      setSelected([]); loadData()
    } catch (e: any) { message.error(e.message) }
  }

  const doImport = async () => {
    let rows: any[]
    try { rows = JSON.parse(importText) } catch { message.error('不是合法的 JSON'); return }
    if (!Array.isArray(rows)) { message.error('需要是 JSON 数组'); return }
    try {
      const r: any = await api.post(`/data/${code}/import`, { rows })
      setImportResult(r)
      message.success(`导入完成：成功 ${r.success}，失败 ${r.failed}`)
      loadData()
    } catch (e: any) { message.error(e.message) }
  }

  // CSV 转 JSON（简单实现，支持引号包裹）
  const csvToJson = (text: string) => {
    const lines = text.trim().split('\n').filter(Boolean)
    if (lines.length < 2) return []
    const parseLine = (line: string) => {
      const out: string[] = []; let cur = ''; let quoted = false
      for (let i = 0; i < line.length; i++) {
        const ch = line[i]
        if (ch === '"') { if (quoted && line[i + 1] === '"') { cur += '"'; i++ } else quoted = !quoted }
        else if (ch === ',' && !quoted) { out.push(cur); cur = '' }
        else cur += ch
      }
      out.push(cur); return out
    }
    const header = parseLine(lines[0]).map(h => h.replace(/\s*\(.*\)$/, '').trim())
    return lines.slice(1).map(line => {
      const vals = parseLine(line); const obj: any = {}
      header.forEach((h, i) => { if (h) obj[h] = vals[i] })
      return obj
    })
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <Title level={3} style={{ marginBottom: 4 }}>{entity?.name || code}</Title>
          <Text type="secondary">共 {total} 条记录 · 由元数据定义自动生成</Text>
        </div>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={loadData}>刷新</Button>
          <Button icon={<DownloadOutlined />} onClick={() => { window.location.href = `/api/data/${code}/export` }}>导出 CSV</Button>
          <Button icon={<UploadOutlined />} onClick={() => { setImportOpen(true); setImportResult(null); setImportText('') }}>导入</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openModal()}>新增记录</Button>
        </Space>
      </div>

      <Card size="small" style={{ marginBottom: 16 }}>
        <Space wrap>
          <Input.Search allowClear placeholder="全文搜索" value={keyword}
            onChange={e => setKeyword(e.target.value)} onSearch={loadData}
            style={{ width: 220 }} enterButton={<SearchOutlined />} />
          {searchableFields.slice(0, 4).map((f: any) => {
            const o = parseOptions(f)
            if (['enum', 'boolean'].includes(f.type)) {
              const opts = (o.values || []).map((v: any) => typeof v === 'string' ? { value: v, label: v } : { value: v.value, label: v.label })
              return <Select key={f.code} allowClear placeholder={`筛选${f.name}`} style={{ width: 140 }}
                value={filters[f.code] || undefined} options={opts}
                onChange={v => setFilters(p => ({ ...p, [f.code]: v || '' }))} />
            }
            return <Input key={f.code} allowClear placeholder={`筛选${f.name}`} style={{ width: 140 }}
              value={filters[f.code] || ''} onChange={e => setFilters(p => ({ ...p, [f.code]: e.target.value }))} />
          })}
          {(keyword || Object.values(filters).some(Boolean)) && (
            <Button type="link" onClick={() => { setKeyword(''); setFilters({}) }}>清空筛选</Button>
          )}
          {selected.length > 0 && (
            <Popconfirm title={`删除选中的 ${selected.length} 条？`} onConfirm={batchDelete}>
              <Button danger size="small">批量删除 ({selected.length})</Button>
            </Popconfirm>
          )}
        </Space>
      </Card>

      <Table rowKey="id" columns={columns} dataSource={rows} loading={loading}
        size="small" scroll={{ x: true }}
        rowSelection={{ selectedRowKeys: selected, onChange: (keys) => setSelected(keys as number[]) }}
        pagination={{
          current: page, pageSize: size, total,
          showSizeChanger: true, showTotal: (t) => `共 ${t} 条`,
          onChange: (p, s) => { setPage(p); setSize(s) },
        }} />

      <Modal title={editing ? '编辑记录' : '新增记录'} open={modalOpen} onOk={save} onCancel={() => setModalOpen(false)} okText="保存" width={560}>
        <Form form={form} layout="vertical" style={{ marginTop: 20 }}>
          {fields.filter((f: any) => parseOptions(f).show_in_form !== false).map((f: any) => {
            const o = parseOptions(f)
            return (
              <Form.Item key={f.code} name={f.code} label={f.name}
                extra={o.help}
                rules={f.required && !o.readonly ? [{ required: true, message: `请输入${f.name}` }] : []}
                valuePropName={f.type === 'boolean' && !o.readonly ? 'checked' : 'value'}>
                {renderField(f)}
              </Form.Item>
            )
          })}
        </Form>
      </Modal>

      <Modal title="导入数据" open={importOpen} onCancel={() => setImportOpen(false)}
        footer={null} width={620}>
        <Alert type="info" showIcon style={{ marginBottom: 12 }}
          message="粘贴 JSON 数组或 CSV 内容" description="CSV 首行为字段编码，可从「导出 CSV」获取格式参考。单次最多 1000 行。" />
        <Input.TextArea rows={10} value={importText} onChange={e => setImportText(e.target.value)}
          placeholder={'[{"name":"设备A","status":"active"}, ...]'} />
        <Space style={{ marginTop: 12 }}>
          <Button type="primary" onClick={async () => {
            if (importText.trim().startsWith('[')) { doImport() }
            else { const json = csvToJson(importText); setImportText(JSON.stringify(json, null, 2)); message.info('已转换 CSV 为 JSON，确认后点击导入') }
          }}>解析并导入</Button>
          <Upload accept=".csv,.json" showUploadList={false} beforeUpload={(file) => {
            const reader = new FileReader()
            reader.onload = () => setImportText(String(reader.result || ''))
            reader.readAsText(file)
            return false
          }}><Button>选择文件</Button></Upload>
        </Space>
        {importResult && (
          <Alert style={{ marginTop: 12 }} type={importResult.failed ? 'warning' : 'success'}
            message={`成功 ${importResult.success} 条，失败 ${importResult.failed} 条`}
            description={(importResult.errors || []).map((e: string, i: number) => <div key={i}>{e}</div>)} />
        )}
      </Modal>
    </div>
  )
}
