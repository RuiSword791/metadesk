import { useEffect, useState } from 'react'
import { Layout, Menu, Avatar, Dropdown, Button, message } from 'antd'
import {
  DashboardOutlined, AppstoreOutlined, DatabaseOutlined, SettingOutlined,
  LogoutOutlined, MenuFoldOutlined, MenuUnfoldOutlined,
} from '@ant-design/icons'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import { api, clearToken, getToken } from '../api/client'

const { Sider, Header, Content } = Layout

export default function MainLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [entities, setEntities] = useState<any[]>([])
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    if (!getToken()) return
    api.get('/meta/entities').then(setEntities).catch(() => {})
  }, [location.pathname])

  const logout = () => {
    clearToken()
    window.location.href = '/login'
  }

  const menuItems = [
    { key: '/', icon: <DashboardOutlined />, label: '控制台' },
    { key: '/entities', icon: <AppstoreOutlined />, label: '元数据设计' },
    {
      key: 'data',
      icon: <DatabaseOutlined />,
      label: '数据管理',
      children: entities.filter((e: any) => e.status === 'published').map((e: any) => ({
        key: `/data/${e.code}`,
        label: e.name,
      })),
    },
    { key: '/system', icon: <SettingOutlined />, label: '系统设置' },
  ]

  const selectedKey = location.pathname.startsWith('/data/')
    ? location.pathname
    : location.pathname

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider collapsible collapsed={collapsed} onCollapse={setCollapsed} theme="light"
        trigger={null} width={220} style={{ borderRight: '1px solid #eee' }}>
        <div style={{ height: 64, display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: collapsed ? 20 : 22, fontWeight: 800, color: '#4f46e5', letterSpacing: -1 }}>
          {collapsed ? 'M' : 'MetaDesk'}
        </div>
        <Menu mode="inline" items={menuItems} selectedKeys={[selectedKey]}
          onClick={({ key }) => { if (!key.startsWith('data')) navigate(key) }} />
      </Sider>
      <Layout>
        <Header style={{ background: '#fff', padding: '0 24px', display: 'flex', alignItems: 'center',
          justifyContent: 'space-between', borderBottom: '1px solid #eee' }}>
          <Button type="text" icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => setCollapsed(!collapsed)} />
          <Dropdown menu={{ items: [{ key: 'logout', icon: <LogoutOutlined />, label: '退出登录', onClick: logout }] }}>
            <div style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Avatar style={{ background: '#4f46e5' }}>A</Avatar>
              <span>管理员</span>
            </div>
          </Dropdown>
        </Header>
        <Content style={{ margin: 24, padding: 24, background: '#fff', borderRadius: 12, minHeight: 360 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  )
}
