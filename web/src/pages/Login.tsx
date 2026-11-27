import { useState } from 'react'
import { Button, Input, Checkbox, message } from 'antd'
import { UserOutlined, LockOutlined } from '@ant-design/icons'
import { api, setToken } from '../api/client'
import { saveAuth } from '../stores/auth'

export default function Login() {
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async () => {
    if (!username || !password) {
      message.warning('请输入用户名和密码')
      return
    }
    setLoading(true)
    try {
      const data: any = await api.post('/auth/login', { username, password })
      setToken(data.token)
      saveAuth(data.user, data.permissions || [])
      window.location.href = '/'
    } catch (e: any) {
      message.error(e.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="auth-logo">
          <h1>MetaDesk</h1>
          <p>元数据驱动的通用管理平台</p>
        </div>
        <div style={{ display: 'grid', gap: 16 }}>
          <div>
            <Input size="large" value={username} onChange={e => setUsername(e.target.value)}
              prefix={<UserOutlined />} placeholder="用户名" onPressEnter={submit} />
          </div>
          <div>
            <Input.Password size="large" value={password} onChange={e => setPassword(e.target.value)}
              prefix={<LockOutlined />} placeholder="密码" onPressEnter={submit} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Checkbox>记住我</Checkbox>
            <a style={{ fontSize: 13 }}>忘记密码？</a>
          </div>
          <Button type="primary" size="large" block loading={loading} onClick={submit}>登录</Button>
        </div>
      </div>
    </div>
  )
}
