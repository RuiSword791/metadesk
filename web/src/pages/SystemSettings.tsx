import { useEffect, useState } from 'react'
import { Card, Tabs, Table, Tag, Typography, Descriptions, Button, message } from 'antd'
import { api } from '../api/client'

const { Title, Text } = Typography

export default function SystemSettings() {
  const [configs, setConfigs] = useState<any[]>([])
  const [opLogs, setOpLogs] = useState<any[]>([])
  const [loginLogs, setLoginLogs] = useState<any[]>([])

  useEffect(() => {
    api.get('/system/configs').then(setConfigs).catch(() => {})
    api.get('/system/logs/operations').then(setOpLogs).catch(() => {})
    api.get('/system/logs/logins').then(setLoginLogs).catch(() => {})
  }, [])

  return (
    <div>
      <div className="page-header">
        <div>
          <Title level={3} style={{ marginBottom: 4 }}>系统设置</Title>
          <Text type="secondary">配置、字典、审计日志</Text>
        </div>
      </div>

      <Tabs items={[
        {
          key: 'config', label: '站点配置', children: (
            <Card>
              {configs.length === 0 ? <Text type="secondary">暂无配置（初始化向导保存的配置会显示在这里）</Text> : (
                <Descriptions bordered column={2} size="small" items={configs.map(c => ({
                  key: c.id, label: `${c.group}.${c.key}`, children: c.value || '—',
                }))} />
              )}
              <div className="hint" style={{ marginTop: 16 }}>
                配置存在数据库中，可通过后台接口修改（PUT /api/system/configs），改完即时生效。
              </div>
            </Card>
          ),
        },
        {
          key: 'logs', label: '操作日志', children: (
            <Table rowKey="id" size="small" pagination={{ pageSize: 10 }} dataSource={opLogs} columns={[
              { title: '时间', dataIndex: 'created_at', render: (v: string) => new Date(v).toLocaleString() },
              { title: '操作人', dataIndex: 'username' },
              { title: '动作', dataIndex: 'action', render: (v: string) => <Tag color="blue">{v}</Tag> },
              { title: '实体', dataIndex: 'entity_code' },
              { title: '记录ID', dataIndex: 'record_id' },
              { title: 'IP', dataIndex: 'ip' },
            ]} />
          ),
        },
        {
          key: 'login', label: '登录日志', children: (
            <Table rowKey="id" size="small" pagination={{ pageSize: 10 }} dataSource={loginLogs} columns={[
              { title: '时间', dataIndex: 'created_at', render: (v: string) => new Date(v).toLocaleString() },
              { title: '用户名', dataIndex: 'username' },
              { title: '结果', dataIndex: 'success', render: (v: boolean) => v ? <Tag color="green">成功</Tag> : <Tag color="red">失败</Tag> },
              { title: '原因', dataIndex: 'reason' },
              { title: 'IP', dataIndex: 'ip' },
            ]} />
          ),
        },
      ]} />
    </div>
  )
}
