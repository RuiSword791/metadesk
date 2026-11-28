package models

import (
	"encoding/json"
	"time"

	"gorm.io/gorm"
)

// ---------- 系统：组织与权限 ----------

type User struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	Username  string    `gorm:"size:64;uniqueIndex;not null" json:"username"`
	Password  string    `gorm:"size:128;not null" json:"-"`
	Nickname  string    `gorm:"size:64" json:"nickname"`
	Email     string    `gorm:"size:128" json:"email"`
	Phone     string    `gorm:"size:32" json:"phone"`
	DeptID    uint      `json:"dept_id"`
	Status    int       `gorm:"default:1" json:"status"`
	Roles     []Role    `gorm:"many2many:user_roles" json:"roles,omitempty"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

type Role struct {
	ID          uint      `gorm:"primaryKey" json:"id"`
	Code        string    `gorm:"size:64;uniqueIndex;not null" json:"code"`
	Name        string    `gorm:"size:64;not null" json:"name"`
	Description string    `gorm:"size:255" json:"description"`
	Permissions string    `gorm:"type:text" json:"permissions"` // JSON 数组
	CreatedAt   time.Time `json:"created_at"`
}

type UserRole struct {
	UserID uint `gorm:"primaryKey" json:"user_id"`
	RoleID uint `gorm:"primaryKey" json:"role_id"`
}

type Department struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	Name      string    `gorm:"size:64;not null" json:"name"`
	ParentID  uint      `gorm:"default:0" json:"parent_id"`
	Sort      int       `gorm:"default:0" json:"sort"`
	CreatedAt time.Time `json:"created_at"`
}

// ---------- 系统：安装向导 ----------

type InstallState struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	Step      int       `gorm:"default:1" json:"step"`
	Data      string    `gorm:"type:text" json:"data"` // JSON，保存已填配置
	Completed bool      `gorm:"default:false" json:"completed"`
	UpdatedAt time.Time `json:"updated_at"`
}

// ---------- 元数据 ----------

type App struct {
	ID          uint      `gorm:"primaryKey" json:"id"`
	Code        string    `gorm:"size:64;uniqueIndex;not null" json:"code"`
	Name        string    `gorm:"size:128;not null" json:"name"`
	Description string    `gorm:"size:255" json:"description"`
	CreatedAt   time.Time `json:"created_at"`
}

type Entity struct {
	ID          uint      `gorm:"primaryKey" json:"id"`
	AppID       uint      `gorm:"default:1" json:"app_id"`
	Code        string    `gorm:"size:64;not null" json:"code"`
	Name        string    `gorm:"size:128;not null" json:"name"`
	TitleField  string    `gorm:"size:64;default:'name'" json:"title_field"`
	Icon        string    `gorm:"size:64" json:"icon"`
	IsTree      bool      `gorm:"default:false" json:"is_tree"`
	Status      string    `gorm:"size:16;default:'draft'" json:"status"` // draft/published
	Options     string    `gorm:"type:text" json:"options"`
	Version     int       `gorm:"default:0" json:"version"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

type Field struct {
	ID         uint      `gorm:"primaryKey" json:"id"`
	EntityID   uint      `gorm:"index;not null" json:"entity_id"`
	Code       string    `gorm:"size:64;not null" json:"code"`
	Name       string    `gorm:"size:128;not null" json:"name"`
	Type       string    `gorm:"size:32;not null" json:"type"`
	Required   bool      `gorm:"default:false" json:"required"`
	DefaultVal string    `gorm:"type:text" json:"default_val"`
	Options    string    `gorm:"type:text" json:"options"` // 校验/关联/显示规则 JSON
	Sort       int       `gorm:"default:0" json:"sort"`
	CreatedAt  time.Time `json:"created_at"`
}

type EntityVersion struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	EntityID  uint      `gorm:"index;not null" json:"entity_id"`
	Version   int       `not null" json:"version"`
	Schema    string    `gorm:"type:text" json:"schema"` // 元数据快照 JSON
	CreatedAt time.Time `json:"created_at"`
}

// ---------- 动态数据 ----------

type DataRow struct {
	ID         uint      `gorm:"primaryKey" json:"id"`
	EntityCode string    `gorm:"size:64;index;not null" json:"entity_code"`
	Payload    string    `gorm:"type:text;not null" json:"payload"` // JSON 对象
	CreatedBy  uint      `json:"created_by"`
	UpdatedBy  uint      `json:"updated_by"`
	CreatedAt  time.Time `json:"created_at"`
	UpdatedAt  time.Time `json:"updated_at"`
	DeletedAt  gorm.DeletedAt `gorm:"index" json:"-"`
}

// ---------- 配置 ----------

type Config struct {
	ID       uint   `gorm:"primaryKey" json:"id"`
	Group    string `gorm:"size:64;index" json:"group"`
	Key      string `gorm:"size:128;not null" json:"key"`
	Value    string `gorm:"type:text" json:"value"`
	Type     string `gorm:"size:32" json:"type"`
	Public   bool   `gorm:"default:false" json:"public"`
	Version  int    `gorm:"default:1" json:"version"`
}

type Dict struct {
	ID   uint   `gorm:"primaryKey" json:"id"`
	Code string `gorm:"size:64;uniqueIndex;not null" json:"code"`
	Name string `gorm:"size:128" json:"name"`
}

type DictItem struct {
	ID     uint   `gorm:"primaryKey" json:"id"`
	DictID uint   `gorm:"index;not null" json:"dict_id"`
	Label  string `gorm:"size:128" json:"label"`
	Value  string `gorm:"size:64" json:"value"`
	Sort   int    `gorm:"default:0" json:"sort"`
}

// ---------- 审计 ----------

type OperationLog struct {
	ID         uint      `gorm:"primaryKey" json:"id"`
	UserID     uint      `json:"user_id"`
	Username   string    `gorm:"size:64" json:"username"`
	Action     string    `gorm:"size:32" json:"action"`
	EntityCode string    `gorm:"size:64" json:"entity_code"`
	RecordID   uint      `json:"record_id"`
	Detail     string    `gorm:"type:text" json:"detail"`
	IP         string    `gorm:"size:64" json:"ip"`
	CreatedAt  time.Time `json:"created_at"`
}

type LoginLog struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	Username  string    `gorm:"size:64" json:"username"`
	Success   bool      `json:"success"`
	Reason    string    `gorm:"size:128" json:"reason"`
	IP        string    `gorm:"size:64" json:"ip"`
	CreatedAt time.Time `json:"created_at"`
}

// ---------- 工具 ----------

func ToJSON(v interface{}) string {
	if v == nil { return "{}" }
	b, _ := json.Marshal(v)
	if string(b) == "null" { return "{}" }
	return string(b)
}
