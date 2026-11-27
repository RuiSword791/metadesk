//go:build embed

package main

import (
	"embed"
	"io/fs"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

//go:embed webroot
var webFS embed.FS

func hasEmbeddedWeb() bool { return true }

func registerEmbeddedWeb(r *gin.Engine) {
	sub, err := fs.Sub(webFS, "webroot")
	if err != nil {
		panic(err)
	}
	fileServer := http.FileServer(http.FS(sub))

	r.NoRoute(func(c *gin.Context) {
		path := strings.TrimPrefix(c.Request.URL.Path, "/")
		if path == "" {
			path = "index.html"
		}
		if _, err := fs.Stat(sub, path); err == nil {
			fileServer.ServeHTTP(c.Writer, c.Request)
			return
		}
		// SPA 路由回退到 index.html
		index, err := fs.ReadFile(sub, "index.html")
		if err != nil {
			c.String(500, "index.html not found in embed")
			return
		}
		c.Data(200, "text/html; charset=utf-8", index)
	})
}
