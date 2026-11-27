package setup

import (
	"encoding/json"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"github.com/RuiSword791/metadesk/api/internal/auth"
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

// hasCompleted 是否存在任意一条完成记录（兼容旧数据里状态分散在多行的情况）
func hasCompleted(db *gorm.DB) bool {
	var s models.InstallState
	return db.Where("completed = ?", true).First(&s).Error == nil
}

// latestState 取最新一条安装状态；没有就创建一条。用于 SaveStep/Finish 共用同一行。
func latestState(db *gorm.DB) *models.InstallState {
	var s models.InstallState
	if err := db.Order("id desc").First(&s).Error; err != nil {
		s = models.InstallState{Step: 1, Data: "{}"}
		_ = db.Create(&s).Error
	}
	return &s
}

// Status 查询初始化状态
func (h *Handler) Status(c *gin.Context) {
	if hasCompleted(h.db) {
		response.OK(c, gin.H{"completed": true, "step": 5})
		return
	}
	s := latestState(h.db)
	response.OK(c, gin.H{"completed": s.Completed, "step": s.Step})
}

type saveStepReq struct {
	Step int                    `json:"step" binding:"required"`
	Data map[string]interface{} `json:"data"`
}

// SaveStep 保存向导步骤（断点续配）
func (h *Handler) SaveStep(c *gin.Context) {
	var req saveStepReq
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "参数错误")
		return
	}
	s := latestState(h.db)

	var merged map[string]interface{}
	_ = json.Unmarshal([]byte(s.Data), &merged)
	if merged == nil {
		merged = map[string]interface{}{}
	}
	for k, v := range req.Data {
		merged[k] = v
	}
	s.Data = models.ToJSON(merged)
	s.Step = req.Step
	h.db.Save(&s)
	response.OK(c, gin.H{"step": s.Step})
}

type finishReq struct {
	Site struct {
		Name    string `json:"name"`
		Logo    string `json:"logo"`
		Language string `json:"language"`
		Timezone string `json:"timezone"`
	} `json:"site"`
	Admin struct {
		Username string `json:"username"`
		Password string `json:"password"`
		Email    string `json:"email"`
	} `json:"admin"`
	Storage struct {
		Type string `json:"type"`
	} `json:"storage"`
	Auth struct {
		Mode string `json:"mode"`
	} `json:"auth"`
	Mail struct {
		Host string `json:"host"`
		Port string `json:"port"`
		From string `json:"from"`
	} `json:"mail"`
}

// Finish 完成初始化：创建管理员 + 默认配置 + 上锁
func (h *Handler) Finish(c *gin.Context) {
	var req finishReq
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "参数错误")
		return
	}
	if req.Admin.Username == "" || len(req.Admin.Password) < 8 {
		response.BadRequest(c, "用户名必填，密码至少 8 位")
		return
	}

	// 已初始化则拒绝（兼容状态分散在多行的旧数据）
	if hasCompleted(h.db) {
		response.Fail(c, 409, "系统已初始化")
		return
	}

	tx := h.db.Begin()
	defer func() {
		if r := recover(); r != nil {
			tx.Rollback()
		}
	}()

	hash, err := auth.HashPassword(req.Admin.Password)
	if err != nil {
		tx.Rollback()
		response.Fail(c, 500, "密码处理失败")
		return
	}

	admin := models.User{Username: req.Admin.Username}
	if err := tx.Where("username = ?", req.Admin.Username).FirstOrCreate(&admin).Error; err != nil {
		tx.Rollback()
		response.Fail(c, 500, "创建管理员失败: "+err.Error())
		return
	}
	// 幂等：已存在则更新凭据，避免重复点击向导失败
	admin.Password = hash
	admin.Nickname = "管理员"
	admin.Email = req.Admin.Email
	admin.Status = 1
	if err := tx.Save(&admin).Error; err != nil {
		tx.Rollback()
		response.Fail(c, 500, "保存管理员失败")
		return
	}

	// 默认角色
	adminRole := models.Role{Code: "admin", Name: "超级管理员", Description: "系统内置", Permissions: `["*"]`}
	if err := tx.FirstOrCreate(&adminRole, models.Role{Code: "admin"}).Error; err != nil {
		tx.Rollback()
		response.Fail(c, 500, "创建角色失败")
		return
	}
	var linkCount int64
	tx.Model(&models.UserRole{}).Where("user_id = ? AND role_id = ?", admin.ID, adminRole.ID).Count(&linkCount)
	if linkCount == 0 {
		if err := tx.Create(&models.UserRole{UserID: admin.ID, RoleID: adminRole.ID}).Error; err != nil {
			tx.Rollback()
			response.Fail(c, 500, "绑定角色失败")
			return
		}
	}

	// 默认应用
	app := models.App{Code: "default", Name: "默认应用", Description: "系统内置"}
	if err := tx.FirstOrCreate(&app, models.App{Code: "default"}).Error; err != nil {
		tx.Rollback()
		response.Fail(c, 500, "创建应用失败")
		return
	}

	// 默认配置（站点信息来自向导）
	configs := []models.Config{
		{Group: "site", Key: "name", Value: req.Site.Name, Type: "string", Public: true},
		{Group: "site", Key: "logo", Value: req.Site.Logo, Type: "string", Public: true},
		{Group: "site", Key: "language", Value: req.Site.Language, Type: "string", Public: true},
		{Group: "site", Key: "timezone", Value: req.Site.Timezone, Type: "string", Public: true},
		{Group: "storage", Key: "type", Value: req.Storage.Type, Type: "string"},
		{Group: "auth", Key: "mode", Value: req.Auth.Mode, Type: "string"},
		{Group: "mail", Key: "host", Value: req.Mail.Host, Type: "string"},
		{Group: "mail", Key: "port", Value: req.Mail.Port, Type: "string"},
		{Group: "mail", Key: "from", Value: req.Mail.From, Type: "string"},
	}
	for _, cfg := range configs {
		if cfg.Value == "" {
			continue
		}
		var existingCfg models.Config
		err := tx.Where("`group` = ? AND `key` = ?", cfg.Group, cfg.Key).First(&existingCfg).Error
		if err == nil {
			existingCfg.Value = cfg.Value
			tx.Save(&existingCfg)
		} else if err := tx.Create(&cfg).Error; err != nil {
			tx.Rollback()
			response.Fail(c, 500, "保存配置失败")
			return
		}
	}

	// 先清掉历史遗留的多行状态，只保留一条，避免写入行与读取行错位
	tx.Where("1 = 1").Delete(&models.InstallState{})
	s := &models.InstallState{Step: 5, Data: "{}", Completed: true}
	if err := tx.Create(s).Error; err != nil {
		tx.Rollback()
		response.Fail(c, 500, "更新安装状态失败")
		return
	}
	tx.Commit()

	token, _ := auth.GenerateToken(h.secret, admin.ID, admin.Username, 12*time.Hour)
	response.OKWithMessage(c, gin.H{
		"token": token, "user": admin,
		"permissions": []string{"*"}, "is_admin": true,
	}, "初始化完成")
}

// RequireSetup 未完成初始化时要求走向导（在 main 里作为全局判断）
func (h *Handler) IsCompleted() bool {
	return hasCompleted(h.db)
}

func (h *Handler) RegisterPublic(r *gin.RouterGroup) {
	r.GET("/setup/status", h.Status)
	r.POST("/setup/step", h.SaveStep)
	r.POST("/setup/finish", h.Finish)
}
