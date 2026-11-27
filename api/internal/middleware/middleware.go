package middleware

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/RuiSword791/metadesk/api/internal/auth"
	"github.com/RuiSword791/metadesk/api/internal/models"
	"github.com/RuiSword791/metadesk/api/internal/response"
)

func Trace() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Set("traceId", uuid.New().String()[:8])
		c.Next()
	}
}

func CORS(origins []string) gin.HandlerFunc {
	return func(c *gin.Context) {
		origin := c.GetHeader("Origin")
		allow := "*"
		for _, o := range origins {
			if o == "*" || o == origin {
				allow = o
				break
			}
		}
		c.Header("Access-Control-Allow-Origin", allow)
		c.Header("Access-Control-Allow-Headers", "Content-Type, Authorization")
		c.Header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		if c.Request.Method == http.MethodOptions {
			c.AbortWithStatus(http.StatusNoContent)
			return
		}
		c.Next()
	}
}

func JWT(secret string, db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		h := c.GetHeader("Authorization")
		if !strings.HasPrefix(h, "Bearer ") {
			response.Unauthorized(c, "missing token")
			c.Abort()
			return
		}
		claims, err := auth.ParseToken(secret, strings.TrimPrefix(h, "Bearer "))
		if err != nil {
			response.Unauthorized(c, "invalid or expired token")
			c.Abort()
			return
		}
		c.Set("userID", claims.UserID)
		c.Set("username", claims.Username)

		// 加载角色与权限点（用于前端菜单和后端鉴权）
		var user models.User
		if db.Preload("Roles").First(&user, claims.UserID).Error == nil {
			perms := map[string]bool{}
			var isAdmin bool
			for _, role := range user.Roles {
				var list []string
				_ = json.Unmarshal([]byte(role.Permissions), &list)
				for _, p := range list {
					perms[p] = true
					if p == "*" { isAdmin = true }
				}
			}
			c.Set("permissions", perms)
			c.Set("isAdmin", isAdmin)
			c.Set("roles", user.Roles)
		}
		c.Next()
	}
}

// RequirePerm 要求指定权限点，admin 的 "*" 通杀
func RequirePerm(perm string) gin.HandlerFunc {
	return func(c *gin.Context) {
		if c.GetBool("isAdmin") { c.Next(); return }
		perms, _ := c.Get("permissions")
		m, _ := perms.(map[string]bool)
		if m != nil && (m[perm] || m["*"]) {
			c.Next()
			return
		}
		response.Fail(c, 403, "没有权限："+perm)
		c.Abort()
	}
}

func Recovery() gin.HandlerFunc {
	return gin.CustomRecovery(func(c *gin.Context, err interface{}) {
		response.Fail(c, 500, "internal server error")
	})
}

func Logger() gin.HandlerFunc {
	return func(c *gin.Context) {
		start := time.Now()
		c.Next()
		_ = time.Since(start)
	}
}
