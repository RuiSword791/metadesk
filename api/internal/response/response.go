package response

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
)

type Result struct {
	Code      int         `json:"code"`
	Message   string      `json:"message"`
	Data      interface{} `json:"data,omitempty"`
	TraceID   string      `json:"trace_id,omitempty"`
	Timestamp int64       `json:"timestamp"`
}

func build(c *gin.Context, code int, msg string, data interface{}) Result {
	return Result{
		Code: code, Message: msg, Data: data,
		TraceID: c.GetString("traceId"), Timestamp: time.Now().Unix(),
	}
}

func OK(c *gin.Context, data interface{}) {
	c.JSON(http.StatusOK, build(c, 0, "ok", data))
}

func OKWithMessage(c *gin.Context, data interface{}, msg string) {
	c.JSON(http.StatusOK, build(c, 0, msg, data))
}

func Fail(c *gin.Context, code int, msg string) {
	c.JSON(http.StatusOK, build(c, code, msg, nil))
}

func Unauthorized(c *gin.Context, msg string) {
	c.JSON(http.StatusUnauthorized, build(c, 401, msg, nil))
}

func BadRequest(c *gin.Context, msg string) {
	c.JSON(http.StatusBadRequest, build(c, 400, msg, nil))
}
