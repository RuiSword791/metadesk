package config

import (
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

	return &Config{
		ServerPort:  viper.GetString("MD_SERVER_PORT"),
		JWTSecret:   viper.GetString("MD_JWT_SECRET"),
		DBDriver:    viper.GetString("MD_DB_DRIVER"),
		DBDSN:       viper.GetString("MD_DB_DSN"),
		FileStorage: viper.GetString("MD_FILE_STORAGE"),
		UploadDir:   viper.GetString("MD_UPLOAD_DIR"),
		LogLevel:    viper.GetString("MD_LOG_LEVEL"),
		CORSOrigins: strings.Split(viper.GetString("MD_CORS_ORIGINS"), ","),
	}
}
