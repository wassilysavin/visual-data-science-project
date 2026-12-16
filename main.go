package main

import (
	"embed"
	"io/fs"
	"log"
	"os"
	"path/filepath"
	"strconv"

	"github.com/wailsapp/wails/v3/pkg/application"
)

//go:embed all:dist
var assets embed.FS

func main() {
	frontend, err := fs.Sub(assets, "dist")
	if err != nil {
		log.Fatal(err)
	}

	const title = "Visual Decisions"
	var windows application.WindowsOptions
	if len(os.Args) == 3 && os.Args[1] == "--smoke" {
		port, err := strconv.ParseUint(os.Args[2], 10, 16)
		if err != nil || port < 1024 {
			log.Fatal("Invalid test port")
		}
		windows.WebviewUserDataPath, err = filepath.Abs("WebView2")
		if err != nil {
			log.Fatal(err)
		}
		windows.AdditionalBrowserArgs = []string{
			"--remote-debugging-address=127.0.0.1",
			"--remote-debugging-port=" + strconv.FormatUint(port, 10),
		}
	}

	app := application.New(application.Options{
		Name:    title,
		Windows: windows,
		Assets: application.AssetOptions{
			Handler: application.AssetFileServerFS(frontend),
		},
	})
	app.Window.NewWithOptions(application.WebviewWindowOptions{
		Title:      title,
		URL:        "/",
		Width:      1366,
		Height:     768,
		MinWidth:   960,
		MinHeight:  600,
		StartState: application.WindowStateMaximised,
	})
	if err := app.Run(); err != nil {
		log.Fatal(err)
	}
}
