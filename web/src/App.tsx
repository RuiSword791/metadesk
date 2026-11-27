import { useEffect, useState } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { Spin } from 'antd'
import { api, getToken } from './api/client'
import Setup from './pages/Setup'
import Login from './pages/Login'
import MainLayout from './layout/MainLayout'
import Dashboard from './pages/Dashboard'
import Entities from './pages/Entities'
import EntityDesigner from './pages/EntityDesigner'
import DataList from './pages/DataList'
import SystemSettings from './pages/SystemSettings'
import Users from './pages/Users'
import Roles from './pages/Roles'

function App() {
  const [status, setStatus] = useState<{ completed: boolean } | null>(null)
  const location = useLocation()

  useEffect(() => {
    api.get('/setup/status').then(setStatus).catch(() => setStatus({ completed: true }))
  }, [])

  if (!status) {
    return <div className="loading-full"><Spin size="large" tip="加载中..." /></div>
  }

  // 未初始化：强制走向导
  if (!status.completed && location.pathname !== '/setup') {
    return <Navigate to="/setup" replace />
  }
  // 已初始化：向导页不可访问
  if (status.completed && location.pathname === '/setup') {
    return <Navigate to="/login" replace />
  }

  const RequireAuth = ({ children }: { children: React.ReactNode }) =>
    getToken() ? <>{children}</> : <Navigate to="/login" replace />

  return (
    <Routes>
      <Route path="/setup" element={<Setup onDone={() => setStatus({ completed: true })} />} />
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<RequireAuth><MainLayout /></RequireAuth>}>
        <Route index element={<Dashboard />} />
        <Route path="entities" element={<Entities />} />
        <Route path="entities/:id" element={<EntityDesigner />} />
        <Route path="data/:code" element={<DataList />} />
        <Route path="users" element={<Users />} />
        <Route path="roles" element={<Roles />} />
        <Route path="system" element={<SystemSettings />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
