package main

import (
	"embed"
	"io/fs"
	"log"

	"github.com/wailsapp/wails/v3/pkg/application"
)

//go:embed dist/index.html dist/mark.svg dist/assets/*.js dist/assets/*.css dist/assets/*.woff2
var assets embed.FS

func main() {
	frontend, err := fs.Sub(assets, "dist")
	if err != nil {
		log.Fatal(err)
	}

	const title = "Visual Decisions"
	app := application.New(application.Options{
		Name: title,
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
