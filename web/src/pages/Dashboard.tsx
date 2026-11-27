import { useEffect, useState } from 'react'
import { Card, Col, Row, Steps, Button, Typography, Tag, Empty } from 'antd'
import { ArrowRightOutlined, RocketOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { api } from '../api/client'

const { Title, Paragraph, Text } = Typography

export default function Dashboard() {
  const [stats, setStats] = useState<any>({})
  const [entities, setEntities] = useState<any[]>([])
  const navigate = useNavigate()

  useEffect(() => {
    api.get('/system/dashboard').then(setStats).catch(() => {})
    api.get('/meta/entities').then(setEntities).catch(() => {})
  }, [])

  const published = entities.filter((e: any) => e.status === 'published')

  return (
    <div>
      <div className="page-header">
        <div>
          <Title level={3} style={{ marginBottom: 4 }}>控制台</Title>
          <Text type="secondary">欢迎回来，这里是平台概览</Text>
        </div>
        <Button type="primary" icon={<RocketOutlined />} onClick={() => navigate('/entities')}>
          创建第一个实体
        </Button>
      </div>

      <Row gutter={16}>
        {[
          { label: '实体数', value: stats.entities ?? '—' },
          { label: '数据记录', value: stats.records ?? '—' },
          { label: '用户数', value: stats.users ?? '—' },
          { label: '操作数', value: stats.operations ?? '—' },
        ].map((s, i) => (
          <Col span={6} key={i}>
            <Card><div className="stat-card"><div className="value">{s.value}</div><div className="label">{s.label}</div></div></Card>
          </Col>
        ))}
      </Row>

      <Row gutter={16} style={{ marginTop: 16 }}>
        <Col span={14}>
          <Card title="新手引导" style={{ height: '100%' }}>
            <Steps direction="vertical" size="small" current={published.length > 0 ? 3 : 0}
              items={[
                { title: '创建实体', description: '定义一个业务对象，比如"设备""客户"' },
                { title: '添加字段', description: '告诉系统这个对象有哪些属性' },
                { title: '发布实体', description: '发布后自动生成 API 和页面' },
                { title: '开始录入数据', description: '到数据管理里增删改查' },
              ]} />
            <Button type="link" onClick={() => navigate('/entities')}>
              前往元数据设计 <ArrowRightOutlined />
            </Button>
          </Card>
        </Col>
        <Col span={10}>
          <Card title="已发布的实体" style={{ height: '100%' }}>
            {published.length === 0 ? (
              <Empty description="还没有实体，先创建一个吧" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            ) : (
              <div style={{ display: 'grid', gap: 12 }}>
                {published.map((e: any) => (
                  <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div><Text strong>{e.name}</Text><br /><Text type="secondary" style={{ fontSize: 12 }}>{e.code}</Text></div>
                    <Tag color="green">v{e.version}</Tag>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </Col>
      </Row>
    </div>
  )
}
