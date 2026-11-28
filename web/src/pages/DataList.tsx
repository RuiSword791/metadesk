import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  Table, Button, Modal, Form, Input, InputNumber, Select, DatePicker, Switch,
  Space, Popconfirm, message, Typography, Tag, Card, Upload, Alert,
} from 'antd'
import {
  PlusOutlined, EditOutlined, DeleteOutlined, SearchOutlined, DownloadOutlined,
  UploadOutlined, ReloadOutlined, LinkOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { api } from '../api/client'

const { Title, Text } = Typography

function parseOptions(f: any) {
  try {
    const o = JSON.parse(f?.options || '{}')
    return o && typeof o === 'object' && !Array.isArray(o) ? o : {}
  } catch { return {} }
}

export default function DataList() {
  const { code } = useParams()
  const [entity, setEntity] = useState<any>(null)
  const [fields, setFields] = useState<any[]>([])
  const [view, setView] = useState<any>(null) // 视图配置：list_columns / form_groups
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
  // 关联字段下拉：refEntity code -> 选项列表；以及编辑时预填的标签
  const [refOptions, setRefOptions] = useState<Record<string, any[]>>({})
  const [refDetailOpen, setRefDetailOpen] = useState(false)
  const [refDetail, setRefDetail] = useState<any>(null)
  const [refDetailLoading, setRefDetailLoading] = useState(false)
  const [relatedOpen, setRelatedOpen] = useState(false)
  const [related, setRelated] = useState<any[]>([])
  const [relatedLoading, setRelatedLoading] = useState(false)
  const [relatedRow, setRelatedRow] = useState<any>(null)

  const loadRefOptions = (refs: string[]) => {
    refs.forEach(ref => {
      if (refOptions[ref]) return
      api.get(`/data/${ref}/options?limit=200`).then((opts: any[]) => {
        setRefOptions(prev => ({ ...prev, [ref]: opts || [] }))
      }).catch(() => {})
    })
  }

  const loadMeta = () => {
    api.get('/meta/entities').then((list: any[]) => {
      const e = list.find((x: any) => x.code === code)
      if (e) api.get(`/meta/entities/${e.id}`).then((d: any) => {
        setEntity(d.entity); setFields(d.fields)
        const refs = (d.fields || []).filter((f: any) => f.type === 'relation' || f.type === 'reference')
          .map((f: any) => parseOptions(f).ref_entity).filter(Boolean)
        if (refs.length) loadRefOptions(Array.from(new Set(refs)) as string[])
        api.get(`/meta/entities/${e.id}/view`).then(setView).catch(() => setView(null))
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

  // 编辑时把当前关联值补进下拉选项，避免 Select 只显示裸 ID
  const ensureRefValueInOptions = (f: any, current: any, labels: any) => {
    const o = parseOptions(f)
    const ref = o.ref_entity
    if (!ref || current === undefined || current === null) return
    const ids = Array.isArray(current) ? current : [current]
    const have = new Set((refOptions[ref] || []).map((x: any) => Number(x.value)))
    const extra: any[] = []
    ids.forEach((id: any, i: number) => {
      if (!have.has(Number(id))) {
        const lbl = Array.isArray(labels) ? labels[i] : labels
        extra.push({ value: id, label: lbl || `#${id}` })
      }
    })
    if (extra.length) setRefOptions(prev => ({ ...prev, [ref]: [...extra, ...(prev[ref] || [])] }))
  }

  const openModal = (row?: any) => {
    setEditing(row || null)
    form.resetFields()
    if (row) {
      const vals: any = {}
      fields.forEach((f: any) => {
        let v = row[f.code]
        if ((f.type === 'date' || f.type === 'datetime') && v) v = dayjs(v)
        vals[f.code] = v
        if (f.type === 'relation' || f.type === 'reference') {
          ensureRefValueInOptions(f, v, row._labels?.[f.code])
        }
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
      case 'relation': case 'reference': {
        const ref = o.ref_entity || ''
        const opts = refOptions[ref] || []
        return <Select
          mode={o.multiple ? 'multiple' : undefined}
          showSearch allowClear filterOption={false}
          placeholder={o.multiple ? `可多选${f.name}` : `搜索并选择${f.name}`}
          options={opts}
          onSearch={(kw) => {
            api.get(`/data/${ref}/options?q=${encodeURIComponent(kw)}&limit=50`).then((list: any[]) => {
              setRefOptions(prev => ({ ...prev, [ref]: list || [] }))
            }).catch(() => {})
          }}
          notFoundContent={<Text type="secondary">没找到，去对应实体先建几条数据</Text>}
        />
      }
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

  const renderCell = (v: any, f: any, record?: any) => {
    if (v === null || v === undefined || v === '') return <Text type="secondary">—</Text>
    if (typeof v === 'boolean') return v ? <Tag color="green">是</Tag> : <Tag>否</Tag>
    if (f?.type === 'enum') {
      const o = parseOptions(f)
      const matched = (o.values || []).find((x: any) => (typeof x === 'string' ? x : x.value) === String(v))
      const label = matched ? (typeof matched === 'string' ? matched : (matched.label || matched.value)) : String(v)
      return <Tag color="blue">{label}</Tag>
    }
    if (f?.type === 'relation' || f?.type === 'reference') {
      const o = parseOptions(f)
      const label = record?._labels?.[f.code]
      const titles = Array.isArray(label) ? label : (label ? [label] : [])
      const ids = Array.isArray(v) ? v : [v]
      return <Space size={2} wrap>
        {ids.map((rid: any, i: number) => (
          <Tag key={i} color="purple" style={{ cursor: 'pointer' }}
            onClick={() => showRefDetail(o.ref_entity, rid)}>
            {titles[i] || `#${rid}`}
          </Tag>
        ))}
      </Space>
    }
    if (Array.isArray(v)) return <Space size={2}>{v.map((x, i) => <Tag key={i}>{String(x)}</Tag>)}</Space>
    if (typeof v === 'object') return <Text code>{JSON.stringify(v)}</Text>
    const s = String(v)
    return s.length > 40 ? s.slice(0, 40) + '…' : s
  }

  // 查看反向关联：谁引用了这条记录
  const showRelated = async (row: any) => {
    setRelatedRow(row); setRelatedOpen(true); setRelated([]); setRelatedLoading(true)
    try {
      const d: any = await api.get(`/data/${code}/${row.id}/related`)
      setRelated(d || [])
    } catch (e: any) { message.error(e.message) }
    finally { setRelatedLoading(false) }
  }

  // 点击关联标签，弹出关联记录详情
  const showRefDetail = async (refEntity: string, refId: any) => {
    if (!refEntity) return
    setRefDetailOpen(true); setRefDetail(null); setRefDetailLoading(true)
    try {
      const d: any = await api.get(`/data/${refEntity}/${refId}`)
      setRefDetail(d)
    } catch (e: any) {
      setRefDetail({ __error: e.message || '记录不存在或已删除' })
    } finally {
      setRefDetailLoading(false)
    }
  }

  // 列表列：优先按视图配置的勾选和顺序，缺省回退到字段的 show_in_list
  const listFields = (() => {
    const byCode = new Map(fields.map((f: any) => [f.code, f]))
    if (view && Array.isArray(view.list_columns) && view.list_columns.length) {
      return view.list_columns.map((c: string) => byCode.get(c)).filter(Boolean) as any[]
    }
    return fields.filter((f: any) => parseOptions(f).show_in_list !== false).slice(0, 10)
  })()
  const columns: any[] = [
    {
      title: 'ID', dataIndex: 'id', width: 70,
      render: (v: any) => <Text type="secondary">#{v}</Text>,
    },
    ...listFields.map((f: any) => ({
      title: f.name,
      dataIndex: f.code,
      sorter: false,
      render: (v: any, record: any) => renderCell(v, f, record),
    })),
    {
      title: '操作', key: 'action', width: 120,
      render: (_: any, r: any) => (
        <Space>
          <Button size="small" type="text" icon={<LinkOutlined />} title="查看谁关联了这条记录" onClick={() => showRelated(r)} />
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
          {(() => {
            const renderFormItem = (f: any) => {
              const o = parseOptions(f)
              return (
                <Form.Item key={f.code} name={f.code} label={f.name}
                  extra={o.help}
                  rules={f.required && !o.readonly ? [{ required: true, message: `请输入${f.name}` }] : []}
                  valuePropName={f.type === 'boolean' && !o.readonly ? 'checked' : 'value'}>
                  {renderField(f)}
                </Form.Item>
              )
            }
            const byCode = new Map(fields.map((f: any) => [f.code, f]))
            const groups = view?.form_groups
            if (Array.isArray(groups) && groups.length) {
              const grouped = new Set(groups.flatMap((g: any) => g.fields || []))
              const rest = fields.filter((f: any) => !grouped.has(f.code) && parseOptions(f).show_in_form !== false)
              return <>
                {groups.map((g: any, gi: number) => (
                  <div key={gi} style={{ marginBottom: 12 }}>
                    {g.title && <div style={{ fontWeight: 600, marginBottom: 8, paddingBottom: 4, borderBottom: '1px solid #f0f0f0' }}>{g.title}</div>}
                    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(1, Math.min(4, g.columns || 1))}, 1fr)`, gap: 12 }}>
                      {(g.fields || []).map((c: string) => byCode.get(c)).filter(Boolean).map((f: any) => renderFormItem(f))}
                    </div>
                  </div>
                ))}
                {rest.length > 0 && <div style={{ marginBottom: 12 }}>
                  <div style={{ fontWeight: 600, marginBottom: 8, paddingBottom: 4, borderBottom: '1px solid #f0f0f0' }}>其它字段</div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
                    {rest.map((f: any) => renderFormItem(f))}
                  </div>
                </div>}
              </>
            }
            return fields.filter((f: any) => parseOptions(f).show_in_form !== false).map(renderFormItem)
          })()}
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

      {/* 关联记录详情 */}
      <Modal title="关联记录详情" open={refDetailOpen} onCancel={() => setRefDetailOpen(false)} footer={null} width={520}>
        {refDetailLoading && <div>加载中...</div>}
        {!refDetailLoading && refDetail?.__error && <Alert type="error" message={refDetail.__error} />}
        {!refDetailLoading && refDetail && !refDetail.__error && (
          <div style={{ marginTop: 16 }}>
            {Object.entries(refDetail).filter(([k]) => !['id', 'created_at', 'updated_at', '_labels'].includes(k) && !(Array.isArray(refDetail._labels) ))
              .map(([k, v]) => (
                <div key={k} style={{ display: 'flex', padding: '6px 0', borderBottom: '1px solid #f0f0f0' }}>
                  <Text type="secondary" style={{ width: 120, flexShrink: 0 }}>{k}</Text>
                  <span>{v === null || v === undefined ? '—' : String(v)}</span>
                </div>
              ))}
          </div>
        )}
      </Modal>

      {/* 反向关联：谁引用了这条记录 */}
      <Modal title={`谁关联了 #${relatedRow?.id} 这条记录`} open={relatedOpen} onCancel={() => setRelatedOpen(false)} footer={null} width={560}>
        {relatedLoading && <div>加载中...</div>}
        {!relatedLoading && related.length === 0 && <Alert type="info" showIcon message="暂无其它记录关联到这条数据" />}
        {!relatedLoading && related.map((g: any) => (
          <div key={g.entity + g.field} style={{ marginBottom: 16 }}>
            <div style={{ fontWeight: 600, marginBottom: 6 }}>
              {g.entity_name} <Text type="secondary">（字段：{g.field_name}）</Text>
            </div>
            <Space wrap>
              {g.records.map((r: any) => <Tag key={r.id} color="purple">{r.label} #{r.id}</Tag>)}
            </Space>
          </div>
        ))}
      </Modal>
    </div>
  )
}
