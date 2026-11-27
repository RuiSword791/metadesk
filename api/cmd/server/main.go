package main

import (
	"fmt"
	"net/http"
	"os"
	"path/filepath"

	"github.com/gin-gonic/gin"

	"github.com/RuiSword791/metadesk/api/internal/auth"
	"github.com/RuiSword791/metadesk/api/internal/config"
	"github.com/RuiSword791/metadesk/api/internal/data"
	"github.com/RuiSword791/metadesk/api/internal/database"
	"github.com/RuiSword791/metadesk/api/internal/meta"
	"github.com/RuiSword791/metadesk/api/internal/middleware"
	"github.com/RuiSword791/metadesk/api/internal/setup"
)

func main() {
	cfg := config.Load()
	gin.SetMode(gin.ReleaseMode)
	if cfg.LogLevel == "debug" {
		gin.SetMode(gin.DebugMode)
	}

	db, err := database.Connect(cfg)
	if err != nil {
		fmt.Println("database connect failed:", err)
		os.Exit(1)
	}
	if err := database.Migrate(db); err != nil {
		fmt.Println("migrate failed:", err)
		os.Exit(1)
	}

	r := gin.New()
	r.Use(middleware.Recovery(), middleware.Trace(), middleware.CORS(cfg.CORSOrigins), middleware.Logger())

	r.GET("/health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"status": "ok"})
	})

	// 初始化向导（公开）
	setupH := setup.NewHandler(db, cfg.JWTSecret)
	setupH.RegisterPublic(r.Group("/api"))

	// 未初始化时引导前端去 /setup，其余接口仍可访问（前端自行判断）
	authH := auth.NewHandler(db, cfg.JWTSecret)
	adminH := auth.NewAdminHandler(db)
	metaH := meta.NewHandler(db)
	dataH := data.NewHandler(db, metaH)
	sysH := setup.NewSystemHandler(db)

	api := r.Group("/api")

	// 认证（公开）
	authH.Register(api)

	// 需要登录
	protected := api.Group("")
	protected.Use(middleware.JWT(cfg.JWTSecret, db))
	{
		protected.GET("/auth/profile", authH.Profile)
		metaH.Register(protected)
		dataH.Register(protected)
		sysH.Register(protected)
		// 用户/角色/部门管理：需要 admin:* 权限
		admin := protected.Group("")
		admin.Use(middleware.RequirePerm("admin:*"))
		adminH.Register(admin)
	}

	// 静态文件：嵌入模式（单 exe）优先，否则读磁盘目录
	if hasEmbeddedWeb() {
		registerEmbeddedWeb(r)
	} else {
		webDir := os.Getenv("MD_WEB_DIR")
		if webDir == "" {
			webDir = "web/dist"
		}
		if _, err := os.Stat(filepath.Join(webDir, "index.html")); err == nil {
			r.Static("/assets", filepath.Join(webDir, "assets"))
			webIndex := filepath.Join(webDir, "index.html")
			r.NoRoute(func(c *gin.Context) {
				c.File(webIndex)
			})
		}
	}

	addr := ":" + cfg.ServerPort
	fmt.Printf("MetaDesk API listening on %s (db=%s)\n", addr, cfg.DBDriver)
	if err := r.Run(addr); err != nil {
		fmt.Println("server failed:", err)
		os.Exit(1)
	}
}
