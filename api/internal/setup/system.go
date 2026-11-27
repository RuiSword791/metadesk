package setup

import (
	"strconv"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"github.com/RuiSword791/metadesk/api/internal/models"
	"github.com/RuiSword791/metadesk/api/internal/response"
)

// SystemHandler 系统配置、字典、日志
type SystemHandler struct {
	db *gorm.DB
}

func NewSystemHandler(db *gorm.DB) *SystemHandler {
	return &SystemHandler{db: db}
}

func (h *SystemHandler) ListConfigs(c *gin.Context) {
	var list []models.Config
	q := h.db.Order("`group`, `key`")
	if group := c.Query("group"); group != "" {
		q = q.Where("`group` = ?", group)
	}
	q.Find(&list)
	response.OK(c, list)
}

func (h *SystemHandler) SaveConfig(c *gin.Context) {
	var req struct {
		Group  string `json:"group" binding:"required"`
		Key    string `json:"key" binding:"required"`
		Value  string `json:"value"`
		Type   string `json:"type"`
		Public bool   `json:"public"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "参数错误")
		return
	}
	var cfg models.Config
	if err := h.db.Where("`group` = ? AND `key` = ?", req.Group, req.Key).First(&cfg).Error; err == nil {
		cfg.Value = req.Value
		cfg.Version++
		h.db.Save(&cfg)
	} else {
		cfg = models.Config{Group: req.Group, Key: req.Key, Value: req.Value, Type: req.Type, Public: req.Public}
		h.db.Create(&cfg)
	}
	response.OK(c, cfg)
}

func (h *SystemHandler) PublicConfigs(c *gin.Context) {
	var list []models.Config
	h.db.Where("public = ?", true).Find(&list)
	m := gin.H{}
	for _, cfg := range list {
		m[cfg.Group+"."+cfg.Key] = cfg.Value
	}
	response.OK(c, m)
}

func (h *SystemHandler) ListDicts(c *gin.Context) {
	var list []models.Dict
	h.db.Find(&list)
	response.OK(c, list)
}

func (h *SystemHandler) GetDict(c *gin.Context) {
	code := c.Param("code")
	var d models.Dict
	if err := h.db.Where("code = ?", code).First(&d).Error; err != nil {
		response.Fail(c, 404, "字典不存在")
		return
	}
	var items []models.DictItem
	h.db.Where("dict_id = ?", d.ID).Order("sort asc").Find(&items)
	response.OK(c, gin.H{"dict": d, "items": items})
}

func (h *SystemHandler) ListOperationLogs(c *gin.Context) {
	var list []models.OperationLog
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	size, _ := strconv.Atoi(c.DefaultQuery("size", "20"))
	h.db.Order("id desc").Offset((page - 1) * size).Limit(size).Find(&list)
	response.OK(c, list)
}

func (h *SystemHandler) ListLoginLogs(c *gin.Context) {
	var list []models.LoginLog
	h.db.Order("id desc").Limit(50).Find(&list)
	response.OK(c, list)
}

func (h *SystemHandler) Dashboard(c *gin.Context) {
	var entityCount, dataCount, userCount, logCount int64
	h.db.Model(&models.Entity{}).Count(&entityCount)
	h.db.Model(&models.DataRow{}).Count(&dataCount)
	h.db.Model(&models.User{}).Count(&userCount)
	h.db.Model(&models.OperationLog{}).Count(&logCount)
	response.OK(c, gin.H{
		"entities": entityCount, "records": dataCount,
		"users": userCount, "operations": logCount,
	})
}

func (h *SystemHandler) Register(r *gin.RouterGroup) {
	r.GET("/system/dashboard", h.Dashboard)
	r.GET("/system/configs", h.ListConfigs)
	r.POST("/system/configs", h.SaveConfig)
	r.GET("/system/configs/public", h.PublicConfigs)
	r.GET("/system/dicts", h.ListDicts)
	r.GET("/system/dicts/:code", h.GetDict)
	r.GET("/system/logs/operations", h.ListOperationLogs)
	r.GET("/system/logs/logins", h.ListLoginLogs)
}
