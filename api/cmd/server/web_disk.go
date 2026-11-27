//go:build !embed

package main

import "github.com/gin-gonic/gin"

func hasEmbeddedWeb() bool { return false }

func registerEmbeddedWeb(r *gin.Engine) {}
