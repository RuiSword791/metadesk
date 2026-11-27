package meta

import (
	"encoding/json"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"github.com/RuiSword791/metadesk/api/internal/models"
	"github.com/RuiSword791/metadesk/api/internal/response"
)

type Handler struct {
	db *gorm.DB
}

func NewHandler(db *gorm.DB) *Handler {
	return &Handler{db: db}
}

// ---------- 实体 ----------

func (h *Handler) ListEntities(c *gin.Context) {
	var list []models.Entity
	q := h.db.Order("id desc")
	if status := c.Query("status"); status != "" {
		q = q.Where("status = ?", status)
	}
	if err := q.Find(&list).Error; err != nil {
		response.Fail(c, 500, err.Error())
		return
	}
	response.OK(c, list)
}

type entityReq struct {
	Code       string                 `json:"code" binding:"required"`
	Name       string                 `json:"name" binding:"required"`
	TitleField string                 `json:"title_field"`
	Icon       string                 `json:"icon"`
	IsTree     bool                   `json:"is_tree"`
	Options    map[string]interface{} `json:"options"`
}

func (h *Handler) CreateEntity(c *gin.Context) {
	var req entityReq
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "参数错误: "+err.Error())
		return
	}
	var count int64
	h.db.Model(&models.Entity{}).Where("code = ?", req.Code).Count(&count)
	if count > 0 {
		response.Fail(c, 409, "实体编码已存在")
		return
	}
	titleField := req.TitleField
	if titleField == "" {
		titleField = "name"
	}
	e := models.Entity{
		AppID: 1, Code: req.Code, Name: req.Name, TitleField: titleField,
		Icon: req.Icon, IsTree: req.IsTree, Status: "draft",
		Options: models.ToJSON(req.Options),
	}
	if err := h.db.Create(&e).Error; err != nil {
		response.Fail(c, 500, err.Error())
		return
	}
	response.OK(c, e)
}

func (h *Handler) GetEntity(c *gin.Context) {
	id := c.Param("id")
	var e models.Entity
	if err := h.db.First(&e, id).Error; err != nil {
		response.Fail(c, 404, "实体不存在")
		return
	}
	var fields []models.Field
	h.db.Where("entity_id = ?", e.ID).Order("sort asc, id asc").Find(&fields)
	response.OK(c, gin.H{"entity": e, "fields": fields})
}

func (h *Handler) UpdateEntity(c *gin.Context) {
	id := c.Param("id")
	var e models.Entity
	if err := h.db.First(&e, id).Error; err != nil {
		response.Fail(c, 404, "实体不存在")
		return
	}
	var req entityReq
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "参数错误")
		return
	}
	if e.Status == "published" {
		response.Fail(c, 409, "已发布的实体请先切换到草稿再修改")
		return
	}
	e.Name = req.Name
	e.Icon = req.Icon
	e.IsTree = req.IsTree
	if req.TitleField != "" {
		e.TitleField = req.TitleField
	}
	e.Options = models.ToJSON(req.Options)
	h.db.Save(&e)
	response.OK(c, e)
}

func (h *Handler) DeleteEntity(c *gin.Context) {
	id := c.Param("id")
	var e models.Entity
	if err := h.db.First(&e, id).Error; err != nil {
		response.Fail(c, 404, "实体不存在")
		return
	}
	if e.Status == "published" {
		response.Fail(c, 409, "请先撤销发布再删除")
		return
	}
	tx := h.db.Begin()
	tx.Where("entity_id = ?", e.ID).Delete(&models.Field{})
	tx.Delete(&e)
	tx.Commit()
	response.OK(c, gin.H{"id": e.ID})
}

// ---------- 字段 ----------

type fieldReq struct {
	Code       string                 `json:"code" binding:"required"`
	Name       string                 `json:"name" binding:"required"`
	Type       string                 `json:"type" binding:"required"`
	Required   bool                   `json:"required"`
	DefaultVal interface{}            `json:"default_val"`
	Options    map[string]interface{} `json:"options"`
	Sort       int                    `json:"sort"`
}

func (h *Handler) AddField(c *gin.Context) {
	eid := c.Param("id")
	var e models.Entity
	if err := h.db.First(&e, eid).Error; err != nil {
		response.Fail(c, 404, "实体不存在")
		return
	}
	if e.Status == "published" {
		response.Fail(c, 409, "已发布实体不可直接改字段")
		return
	}
	var req fieldReq
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "参数错误")
		return
	}
	var count int64
	h.db.Model(&models.Field{}).Where("entity_id = ? AND code = ?", e.ID, req.Code).Count(&count)
	if count > 0 {
		response.Fail(c, 409, "字段编码已存在")
		return
	}
	f := models.Field{
		EntityID: e.ID, Code: req.Code, Name: req.Name, Type: req.Type,
		Required: req.Required, DefaultVal: models.ToJSON(req.DefaultVal),
		Options: models.ToJSON(req.Options), Sort: req.Sort,
	}
	if err := h.db.Create(&f).Error; err != nil {
		response.Fail(c, 500, err.Error())
		return
	}
	response.OK(c, f)
}

func (h *Handler) UpdateField(c *gin.Context) {
	fid := c.Param("fid")
	var f models.Field
	if err := h.db.First(&f, fid).Error; err != nil {
		response.Fail(c, 404, "字段不存在")
		return
	}
	var req fieldReq
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "参数错误")
		return
	}
	f.Name = req.Name
	f.Type = req.Type
	f.Required = req.Required
	f.DefaultVal = models.ToJSON(req.DefaultVal)
	f.Options = models.ToJSON(req.Options)
	f.Sort = req.Sort
	h.db.Save(&f)
	response.OK(c, f)
}

func (h *Handler) DeleteField(c *gin.Context) {
	fid := c.Param("fid")
	if err := h.db.Delete(&models.Field{}, fid).Error; err != nil {
		response.Fail(c, 500, err.Error())
		return
	}
	response.OK(c, gin.H{"id": fid})
}

// ---------- 发布 / 回滚 ----------

func (h *Handler) Publish(c *gin.Context) {
	id := c.Param("id")
	var e models.Entity
	if err := h.db.First(&e, id).Error; err != nil {
		response.Fail(c, 404, "实体不存在")
		return
	}
	var fields []models.Field
	h.db.Where("entity_id = ?", e.ID).Order("sort asc, id asc").Find(&fields)

	snapshot := gin.H{
		"entity": gin.H{
			"code": e.Code, "name": e.Name, "title_field": e.TitleField,
			"icon": e.Icon, "is_tree": e.IsTree, "options": e.Options,
		},
		"fields": fields,
	}
	schemaBytes, _ := json.Marshal(snapshot)

	tx := h.db.Begin()
	nextVersion := e.Version + 1
	ver := models.EntityVersion{EntityID: e.ID, Version: nextVersion, Schema: string(schemaBytes)}
	if err := tx.Create(&ver).Error; err != nil {
		tx.Rollback()
		response.Fail(c, 500, err.Error())
		return
	}
	e.Status = "published"
	e.Version = nextVersion
	if err := tx.Save(&e).Error; err != nil {
		tx.Rollback()
		response.Fail(c, 500, err.Error())
		return
	}
	tx.Commit()
	response.OKWithMessage(c, gin.H{"version": nextVersion}, "发布成功")
}

func (h *Handler) Unpublish(c *gin.Context) {
	id := c.Param("id")
	var e models.Entity
	if err := h.db.First(&e, id).Error; err != nil {
		response.Fail(c, 404, "实体不存在")
		return
	}
	e.Status = "draft"
	h.db.Save(&e)
	response.OK(c, e)
}

func (h *Handler) Rollback(c *gin.Context) {
	id := c.Param("id")
	var req struct {
		Version int `json:"version" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "参数错误")
		return
	}
	var e models.Entity
	if err := h.db.First(&e, id).Error; err != nil {
		response.Fail(c, 404, "实体不存在")
		return
	}
	var ver models.EntityVersion
	if err := h.db.Where("entity_id = ? AND version = ?", e.ID, req.Version).First(&ver).Error; err != nil {
		response.Fail(c, 404, "版本不存在")
		return
	}
	var snap struct {
		Entity struct {
			Name string `json:"name"`
		} `json:"entity"`
		Fields []models.Field `json:"fields"`
	}
	_ = json.Unmarshal([]byte(ver.Schema), &snap)

	tx := h.db.Begin()
	tx.Where("entity_id = ?", e.ID).Delete(&models.Field{})
	for i := range snap.Fields {
		snap.Fields[i].ID = 0
		snap.Fields[i].EntityID = e.ID
		if err := tx.Create(&snap.Fields[i]).Error; err != nil {
			tx.Rollback()
			response.Fail(c, 500, err.Error())
			return
		}
	}
	e.Name = snap.Entity.Name
	e.Version = req.Version
	e.Status = "published"
	tx.Save(&e)
	tx.Commit()
	response.OKWithMessage(c, gin.H{"version": req.Version}, "回滚成功")
}

func (h *Handler) Versions(c *gin.Context) {
	id := c.Param("id")
	var list []models.EntityVersion
	h.db.Where("entity_id = ?", id).Order("version desc").Find(&list)
	response.OK(c, list)
}

// PublishedSchema 供动态数据引擎读取已发布实体的字段定义
func (h *Handler) PublishedSchema(entityCode string) (*models.Entity, []models.Field, error) {
	var e models.Entity
	if err := h.db.Where("code = ? AND status = ?", entityCode, "published").First(&e).Error; err != nil {
		return nil, nil, err
	}
	var fields []models.Field
	h.db.Where("entity_id = ?", e.ID).Order("sort asc").Find(&fields)
	return &e, fields, nil
}

func (h *Handler) Register(r *gin.RouterGroup) {
	r.GET("/meta/entities", h.ListEntities)
	r.POST("/meta/entities", h.CreateEntity)
	r.GET("/meta/entities/:id", h.GetEntity)
	r.PUT("/meta/entities/:id", h.UpdateEntity)
	r.DELETE("/meta/entities/:id", h.DeleteEntity)
	r.POST("/meta/entities/:id/fields", h.AddField)
	r.PUT("/meta/entities/:id/fields/:fid", h.UpdateField)
	r.DELETE("/meta/entities/:id/fields/:fid", h.DeleteField)
	r.POST("/meta/entities/:id/publish", h.Publish)
	r.POST("/meta/entities/:id/unpublish", h.Unpublish)
	r.POST("/meta/entities/:id/rollback", h.Rollback)
	r.GET("/meta/entities/:id/versions", h.Versions)
}

