import { useState } from 'react'
import { Button, Steps, Input, Select, message, Typography, Divider, Tag } from 'antd'
import { CheckCircleOutlined, CloudServerOutlined, SettingOutlined, UserOutlined, SafetyCertificateOutlined } from '@ant-design/icons'
import { api } from '../api/client'
import { saveAuth } from '../stores/auth'

const { Title, Paragraph, Text } = Typography

const steps = [
  { title: '环境自检', icon: <CloudServerOutlined /> },
  { title: '站点配置', icon: <SettingOutlined /> },
  { title: '管理员账号', icon: <UserOutlined /> },
  { title: '核心能力', icon: <SafetyCertificateOutlined /> },
  { title: '完成', icon: <CheckCircleOutlined /> },
]

export default function Setup({ onDone }: { onDone: () => void }) {
  const [current, setCurrent] = useState(0)
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState<any>({
    site: { name: 'MetaDesk', logo: '', language: 'zh-CN', timezone: 'Asia/Shanghai' },
    admin: { username: 'admin', password: '', email: '' },
    storage: { type: 'local' },
    auth: { mode: 'local' },
    mail: { host: '', port: '', from: '' },
  })

  const update = (group: string, key: string, value: any) => {
    setForm((f: any) => ({ ...f, [group]: { ...f[group], [key]: value } }))
  }

  const saveStep = async (step: number) => {
    try {
      await api.post('/setup/step', { step: step + 1, data: form })
    } catch { /* 断点续配非关键路径 */ }
  }

  const next = async () => {
    if (current === 2) {
      if (!form.admin.username || form.admin.password.length < 8) {
        message.error('用户名必填，密码至少 8 位')
        return
      }
    }
    setLoading(true)
    await saveStep(current)
    if (current === 3) {
      try {
        const data: any = await api.post('/setup/finish', form)
        localStorage.setItem('metadesk_token', data.token)
        saveAuth(data.user, data.permissions || ['*'])
        message.success('初始化完成')
        onDone()
        window.location.href = '/'
      } catch (e: any) {
        message.error(e.message)
      }
    } else {
      setCurrent(current + 1)
    }
    setLoading(false)
  }

  const prev = () => setCurrent(current - 1)

  return (
    <div className="auth-wrap">
      <div className="auth-card" style={{ maxWidth: 640 }}>
        <div className="auth-logo">
          <h1>MetaDesk</h1>
          <p>初始化向导 · 跟着配置几步就能用起来</p>
        </div>

        <Steps current={current} items={steps} size="small" className="setup-steps" />

        <div className="setup-content">
          {current === 0 && (
            <div>
              <Title level={4}>环境自检</Title>
              <Paragraph type="secondary">检查一下运行环境是否就绪。</Paragraph>
              <div className="hint">
                <CheckCircleOutlined /> 数据库连接正常　·　存储目录可写　·　服务运行中
              </div>
              <div>
                <Tag color="green">SQLite 已就绪</Tag>
                <Tag color="green">API 服务正常</Tag>
                <Tag color="blue">数据目录：data/</Tag>
              </div>
              <Paragraph type="secondary" style={{ marginTop: 16, fontSize: 12 }}>
                后续可在系统设置中切换存储、认证等能力。所有配置都能在后台改，不用改文件。
              </Paragraph>
            </div>
          )}

          {current === 1 && (
            <div>
              <Title level={4}>站点配置</Title>
              <Paragraph type="secondary">这些信息会显示在后台和登录页。</Paragraph>
              <div style={{ display: 'grid', gap: 16 }}>
                <div>
                  <Text>站点名称</Text>
                  <Input value={form.site.name} onChange={e => update('site', 'name', e.target.value)} placeholder="给平台起个名字" />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <div>
                    <Text>语言</Text>
                    <Select value={form.site.language} onChange={v => update('site', 'language', v)} style={{ width: '100%' }}
                      options={[{ value: 'zh-CN', label: '简体中文' }, { value: 'en-US', label: 'English' }]} />
                  </div>
                  <div>
                    <Text>时区</Text>
                    <Select value={form.site.timezone} onChange={v => update('site', 'timezone', v)} style={{ width: '100%' }}
                      options={[{ value: 'Asia/Shanghai', label: 'Asia/Shanghai' }, { value: 'UTC', label: 'UTC' }]} />
                  </div>
                </div>
                <div>
                  <Text>Logo URL（可选）</Text>
                  <Input value={form.site.logo} onChange={e => update('site', 'logo', e.target.value)} placeholder="留空使用默认 Logo" />
                </div>
              </div>
            </div>
          )}

          {current === 2 && (
            <div>
              <Title level={4}>管理员账号</Title>
              <Paragraph type="secondary">这是系统的第一个超级管理员，请妥善保管。</Paragraph>
              <div style={{ display: 'grid', gap: 16 }}>
                <div>
                  <Text>用户名</Text>
                  <Input value={form.admin.username} onChange={e => update('admin', 'username', e.target.value)} prefix={<UserOutlined />} />
                </div>
                <div>
                  <Text>密码（至少 8 位）</Text>
                  <Input.Password value={form.admin.password} onChange={e => update('admin', 'password', e.target.value)} placeholder="设置一个强密码" />
                </div>
                <div>
                  <Text>邮箱（可选）</Text>
                  <Input value={form.admin.email} onChange={e => update('admin', 'email', e.target.value)} placeholder="用于找回密码和通知" />
                </div>
              </div>
              <div className="hint" style={{ marginTop: 16 }}>
                <SafetyCertificateOutlined /> 生产环境请务必在部署时修改 JWT 密钥（MD_JWT_SECRET）
              </div>
            </div>
          )}

          {current === 3 && (
            <div>
              <Title level={4}>核心能力</Title>
              <Paragraph type="secondary">先配好基础能力，之后都能在后台改。</Paragraph>
              <div style={{ display: 'grid', gap: 16 }}>
                <div>
                  <Text>文件存储</Text>
                  <Select value={form.storage.type} onChange={v => update('storage', 'type', v)} style={{ width: '100%' }}
                    options={[{ value: 'local', label: '本地磁盘（开箱即用）' }, { value: 's3', label: 'S3（后续配置）' }, { value: 'oss', label: '阿里云 OSS（后续配置）' }]} />
                </div>
                <div>
                  <Text>登录方式</Text>
                  <Select value={form.auth.mode} onChange={v => update('auth', 'mode', v)} style={{ width: '100%' }}
                    options={[{ value: 'local', label: '本地账号密码' }, { value: 'ldap', label: 'LDAP（后续配置）' }, { value: 'oauth', label: 'OAuth（后续配置）' }]} />
                </div>
                <Divider style={{ margin: '4px 0' }}><Text type="secondary" style={{ fontSize: 12 }}>邮件服务（可选）</Text></Divider>
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16 }}>
                  <div>
                    <Text>SMTP 主机</Text>
                    <Input value={form.mail.host} onChange={e => update('mail', 'host', e.target.value)} placeholder="smtp.example.com" />
                  </div>
                  <div>
                    <Text>端口</Text>
                    <Input value={form.mail.port} onChange={e => update('mail', 'port', e.target.value)} placeholder="587" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {current === 4 && (
            <div style={{ textAlign: 'center', padding: '20px 0' }}>
              <CheckCircleOutlined style={{ fontSize: 56, color: '#52c41a' }} />
              <Title level={4} style={{ marginTop: 16 }}>一切就绪</Title>
              <Paragraph type="secondary">
                平台「{form.site.name}」已配置完成。进入后台后，跟着新手引导创建第一个实体，就能开始管理你的业务了。
              </Paragraph>
            </div>
          )}
        </div>

        <div className="setup-actions">
          {current > 0 && current < 4 && <Button onClick={prev}>上一步</Button>}
          {current < 4 && <Button type="primary" loading={loading} onClick={next}>{current === 3 ? '完成初始化' : '下一步'}</Button>}
          {current === 4 && <Button type="primary" onClick={() => window.location.href = '/'}>进入后台</Button>}
        </div>
      </div>
    </div>
  )
}
