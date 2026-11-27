package config

import (
	"crypto/rand"
	"encoding/hex"
	"os"
	"path/filepath"
	"strings"

	"github.com/spf13/viper"
)

type Config struct {
	ServerPort   string
	JWTSecret    string
	DBDriver     string
	DBDSN        string
	FileStorage  string
	UploadDir    string
	LogLevel     string
	CORSOrigins  []string
}

func Load() *Config {
	viper.SetDefault("MD_SERVER_PORT", "8080")
	viper.SetDefault("MD_JWT_SECRET", "change-me-before-you-deploy")
	viper.SetDefault("MD_DB_DRIVER", "sqlite")
	viper.SetDefault("MD_DB_DSN", "data/metadesk.db")
	viper.SetDefault("MD_FILE_STORAGE", "local")
	viper.SetDefault("MD_UPLOAD_DIR", "data/uploads")
	viper.SetDefault("MD_LOG_LEVEL", "info")
	viper.SetDefault("MD_CORS_ORIGINS", "*")

	viper.SetEnvPrefix("")
	viper.AutomaticEnv()
	viper.SetEnvKeyReplacer(strings.NewReplacer("-", "_"))

	// 单机运行时自动生成并持久化 JWT 密钥；显式配置过的优先
	jwtSecret := viper.GetString("MD_JWT_SECRET")
	if jwtSecret == "change-me-before-you-deploy" || jwtSecret == "" {
		if err := os.MkdirAll("data", 0755); err == nil {
			keyFile := filepath.Join("data", "jwt.secret")
			if b, err := os.ReadFile(keyFile); err == nil && len(strings.TrimSpace(string(b))) >= 16 {
				jwtSecret = strings.TrimSpace(string(b))
			} else {
				buf := make([]byte, 32)
				if _, err := rand.Read(buf); err == nil {
					jwtSecret = hex.EncodeToString(buf)
					_ = os.WriteFile(keyFile, []byte(jwtSecret), 0600)
				}
			}
		}
	}

	return &Config{
		ServerPort:  viper.GetString("MD_SERVER_PORT"),
		JWTSecret:   jwtSecret,
		DBDriver:    viper.GetString("MD_DB_DRIVER"),
		DBDSN:       viper.GetString("MD_DB_DSN"),
		FileStorage: viper.GetString("MD_FILE_STORAGE"),
		UploadDir:   viper.GetString("MD_UPLOAD_DIR"),
		LogLevel:    viper.GetString("MD_LOG_LEVEL"),
		CORSOrigins: strings.Split(viper.GetString("MD_CORS_ORIGINS"), ","),
	}
}
