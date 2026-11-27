package auth

import (
	"strconv"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"github.com/RuiSword791/metadesk/api/internal/models"
	"github.com/RuiSword791/metadesk/api/internal/response"
)

// AdminHandler 用户与角色管理
type AdminHandler struct {
	db *gorm.DB
}

func NewAdminHandler(db *gorm.DB) *AdminHandler { return &AdminHandler{db: db} }

// ---------- 用户 ----------

func (h *AdminHandler) ListUsers(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	size, _ := strconv.Atoi(c.DefaultQuery("size", "20"))
	if page < 1 { page = 1 }
	if size < 1 || size > 200 { size = 20 }

	q := h.db.Model(&models.User{})
	if kw := c.Query("q"); kw != "" {
		q = q.Where("username LIKE ? OR nickname LIKE ? OR email LIKE ?", "%"+kw+"%", "%"+kw+"%", "%"+kw+"%")
	}
	var total int64
	q.Count(&total)
	var users []models.User
	if err := q.Preload("Roles").Order("id asc").Offset((page-1)*size).Limit(size).Find(&users).Error; err != nil {
		response.Fail(c, 500, err.Error()); return
	}
	response.OK(c, gin.H{"list": users, "total": total, "page": page, "size": size})
}

type userReq struct {
	Username string `json:"username"`
	Nickname string `json:"nickname"`
	Email    string `json:"email"`
	Phone    string `json:"phone"`
	Password string `json:"password"`
	Status   *int   `json:"status"`
	RoleIDs  []uint `json:"role_ids"`
	DeptID   uint   `json:"dept_id"`
}

func (h *AdminHandler) CreateUser(c *gin.Context) {
	var req userReq
	if err := c.ShouldBindJSON(&req); err != nil || req.Username == "" || len(req.Password) < 8 {
		response.BadRequest(c, "用户名必填，密码至少 8 位"); return
	}
	var count int64
	h.db.Model(&models.User{}).Where("username = ?", req.Username).Count(&count)
	if count > 0 { response.Fail(c, 409, "用户名已存在"); return }

	hash, err := HashPassword(req.Password)
	if err != nil { response.Fail(c, 500, "密码处理失败"); return }
	status := 1
	if req.Status != nil { status = *req.Status }
	u := models.User{
		Username: req.Username, Password: hash, Nickname: req.Nickname,
		Email: req.Email, Phone: req.Phone, Status: status, DeptID: req.DeptID,
	}
	tx := h.db.Begin()
	if err := tx.Create(&u).Error; err != nil {
		tx.Rollback(); response.Fail(c, 500, err.Error()); return
	}
	if err := h.syncRoles(tx, u.ID, req.RoleIDs); err != nil {
		tx.Rollback(); response.Fail(c, 500, "分配角色失败"); return
	}
	tx.Commit()
	response.OK(c, gin.H{"id": u.ID})
}

func (h *AdminHandler) UpdateUser(c *gin.Context) {
	id := c.Param("id")
	var u models.User
	if err := h.db.First(&u, id).Error; err != nil { response.Fail(c, 404, "用户不存在"); return }
	var req userReq
	if err := c.ShouldBindJSON(&req); err != nil { response.BadRequest(c, "参数错误"); return }

	u.Nickname, u.Email, u.Phone, u.DeptID = req.Nickname, req.Email, req.Phone, req.DeptID
	if req.Status != nil { u.Status = *req.Status }
	hashChanged := false
	if req.Password != "" {
		if len(req.Password) < 8 { response.BadRequest(c, "密码至少 8 位"); return }
		hash, err := HashPassword(req.Password)
		if err != nil { response.Fail(c, 500, "密码处理失败"); return }
		u.Password = hash
		hashChanged = true
	}

	tx := h.db.Begin()
	if err := tx.Save(&u).Error; err != nil { tx.Rollback(); response.Fail(c, 500, err.Error()); return }
	if req.RoleIDs != nil {
		if err := h.syncRoles(tx, u.ID, req.RoleIDs); err != nil {
			tx.Rollback(); response.Fail(c, 500, "分配角色失败"); return
		}
	}
	tx.Commit()
	response.OK(c, gin.H{"id": u.ID, "password_changed": hashChanged})
}

func (h *AdminHandler) DeleteUser(c *gin.Context) {
	id := c.Param("id")
	var u models.User
	if err := h.db.First(&u, id).Error; err != nil { response.Fail(c, 404, "用户不存在"); return }
	if u.Username == "admin" { response.Fail(c, 409, "内置管理员不可删除"); return }
	tx := h.db.Begin()
	tx.Where("user_id = ?", u.ID).Delete(&models.UserRole{})
	tx.Delete(&u)
	tx.Commit()
	response.OK(c, gin.H{"id": u.ID})
}

func (h *AdminHandler) syncRoles(tx *gorm.DB, userID uint, roleIDs []uint) error {
	if err := tx.Where("user_id = ?", userID).Delete(&models.UserRole{}).Error; err != nil { return err }
	for _, rid := range roleIDs {
		if err := tx.Create(&models.UserRole{UserID: userID, RoleID: rid}).Error; err != nil { return err }
	}
	return nil
}

// ---------- 角色 ----------

func (h *AdminHandler) ListRoles(c *gin.Context) {
	var list []models.Role
	if err := h.db.Order("id asc").Find(&list).Error; err != nil {
		response.Fail(c, 500, err.Error()); return
	}
	response.OK(c, list)
}

type roleReq struct {
	Code        string   `json:"code"`
	Name        string   `json:"name"`
	Description string   `json:"description"`
	Permissions []string `json:"permissions"`
}

func (h *AdminHandler) CreateRole(c *gin.Context) {
	var req roleReq
	if err := c.ShouldBindJSON(&req); err != nil || req.Code == "" || req.Name == "" {
		response.BadRequest(c, "编码和名称必填"); return
	}
	var count int64
	h.db.Model(&models.Role{}).Where("code = ?", req.Code).Count(&count)
	if count > 0 { response.Fail(c, 409, "角色编码已存在"); return }
	r := models.Role{
		Code: req.Code, Name: req.Name, Description: req.Description,
		Permissions: models.ToJSON(req.Permissions),
	}
	if err := h.db.Create(&r).Error; err != nil { response.Fail(c, 500, err.Error()); return }
	response.OK(c, gin.H{"id": r.ID})
}

func (h *AdminHandler) UpdateRole(c *gin.Context) {
	var r models.Role
	if err := h.db.First(&r, c.Param("id")).Error; err != nil { response.Fail(c, 404, "角色不存在"); return }
	var req roleReq
	if err := c.ShouldBindJSON(&req); err != nil { response.BadRequest(c, "参数错误"); return }
	r.Name, r.Description, r.Permissions = req.Name, req.Description, models.ToJSON(req.Permissions)
	if err := h.db.Save(&r).Error; err != nil { response.Fail(c, 500, err.Error()); return }
	response.OK(c, gin.H{"id": r.ID})
}

func (h *AdminHandler) DeleteRole(c *gin.Context) {
	var r models.Role
	if err := h.db.First(&r, c.Param("id")).Error; err != nil { response.Fail(c, 404, "角色不存在"); return }
	if r.Code == "admin" { response.Fail(c, 409, "内置角色不可删除"); return }
	tx := h.db.Begin()
	tx.Where("role_id = ?", r.ID).Delete(&models.UserRole{})
	tx.Delete(&r)
	tx.Commit()
	response.OK(c, gin.H{"id": r.ID})
}

// ---------- 部门 ----------

func (h *AdminHandler) ListDepartments(c *gin.Context) {
	var list []models.Department
	h.db.Order("sort asc, id asc").Find(&list)
	response.OK(c, list)
}

func (h *AdminHandler) CreateDepartment(c *gin.Context) {
	var d models.Department
	if err := c.ShouldBindJSON(&d); err != nil || d.Name == "" {
		response.BadRequest(c, "部门名称必填"); return
	}
	h.db.Create(&d)
	response.OK(c, gin.H{"id": d.ID})
}

func (h *AdminHandler) UpdateDepartment(c *gin.Context) {
	var d models.Department
	if err := h.db.First(&d, c.Param("id")).Error; err != nil { response.Fail(c, 404, "部门不存在"); return }
	var req models.Department
	if err := c.ShouldBindJSON(&req); err != nil { response.BadRequest(c, "参数错误"); return }
	d.Name, d.ParentID, d.Sort = req.Name, req.ParentID, req.Sort
	h.db.Save(&d)
	response.OK(c, gin.H{"id": d.ID})
}

func (h *AdminHandler) DeleteDepartment(c *gin.Context) {
	var count int64
	h.db.Model(&models.User{}).Where("dept_id = ?", c.Param("id")).Count(&count)
	if count > 0 { response.Fail(c, 409, "部门下还有用户，无法删除"); return }
	h.db.Delete(&models.Department{}, c.Param("id"))
	response.OK(c, gin.H{"id": c.Param("id")})
}

func (h *AdminHandler) Register(r *gin.RouterGroup) {
	r.GET("/admin/users", h.ListUsers)
	r.POST("/admin/users", h.CreateUser)
	r.PUT("/admin/users/:id", h.UpdateUser)
	r.DELETE("/admin/users/:id", h.DeleteUser)
	r.GET("/admin/roles", h.ListRoles)
	r.POST("/admin/roles", h.CreateRole)
	r.PUT("/admin/roles/:id", h.UpdateRole)
	r.DELETE("/admin/roles/:id", h.DeleteRole)
	r.GET("/admin/departments", h.ListDepartments)
	r.POST("/admin/departments", h.CreateDepartment)
	r.PUT("/admin/departments/:id", h.UpdateDepartment)
	r.DELETE("/admin/departments/:id", h.DeleteDepartment)
}
