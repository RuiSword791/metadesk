package auth

import (
	"encoding/json"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"github.com/RuiSword791/metadesk/api/internal/models"
	"github.com/RuiSword791/metadesk/api/internal/response"
)

type Handler struct {
	db     *gorm.DB
	secret string
}

func NewHandler(db *gorm.DB, secret string) *Handler {
	return &Handler{db: db, secret: secret}
}

type loginReq struct {
	Username string `json:"username" binding:"required"`
	Password string `json:"password" binding:"required"`
}

func (h *Handler) Login(c *gin.Context) {
	var req loginReq
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "请输入用户名和密码")
		return
	}
	var user models.User
	if err := h.db.Where("username = ?", req.Username).First(&user).Error; err != nil {
		h.log(c, req.Username, false, "用户不存在")
		response.Fail(c, 400, "用户名或密码错误")
		return
	}
	if user.Status != 1 {
		response.Fail(c, 403, "账号已禁用")
		return
	}
	if !CheckPassword(user.Password, req.Password) {
		h.log(c, req.Username, false, "密码错误")
		response.Fail(c, 400, "用户名或密码错误")
		return
	}

	token, err := GenerateToken(h.secret, user.ID, user.Username, 12*time.Hour)
	if err != nil {
		response.Fail(c, 500, "生成 token 失败")
		return
	}

	// 加载角色
	_ = h.db.Preload("Roles").First(&user, user.ID).Error

	h.log(c, req.Username, true, "登录成功")
	perms := []string{}
	seen := map[string]bool{}
	for _, role := range user.Roles {
		var list []string
		_ = json.Unmarshal([]byte(role.Permissions), &list)
		for _, p := range list {
			if !seen[p] { seen[p] = true; perms = append(perms, p) }
		}
	}
	response.OK(c, gin.H{"token": token, "user": user, "permissions": perms, "is_admin": seen["*"]})
}

func (h *Handler) Profile(c *gin.Context) {
	id := c.GetUint("userID")
	var user models.User
	if err := h.db.Preload("Roles").First(&user, id).Error; err != nil {
		response.Unauthorized(c, "用户不存在")
		return
	}
	// 汇总权限点，供前端做菜单/按钮级控制
	perms := []string{}
	seen := map[string]bool{}
	for _, role := range user.Roles {
		var list []string
		_ = json.Unmarshal([]byte(role.Permissions), &list)
		for _, p := range list {
			if !seen[p] { seen[p] = true; perms = append(perms, p) }
		}
	}
	response.OK(c, gin.H{"user": user, "permissions": perms, "is_admin": seen["*"]})
}

func (h *Handler) log(c *gin.Context, username string, success bool, reason string) {
	_ = h.db.Create(&models.LoginLog{
		Username: username, Success: success, Reason: reason,
		IP: c.ClientIP(),
	}).Error
}

func (h *Handler) Register(r *gin.RouterGroup) {
	r.POST("/auth/login", h.Login)
}
