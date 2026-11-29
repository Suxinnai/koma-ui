package main

import (
	"embed"
	"io/fs"
	"log"
	"net/url"

	"github.com/egoist/mygo"
)

//go:embed all:dist
var gallery embed.FS

func main() {
	frontend, err := fs.Sub(gallery, "dist")
	if err != nil {
		log.Fatal(err)
	}
	mygo.SetFrontend(frontend)
	mygo.App.SetName("KOMA UI Gallery")
	mygo.App.OnWindowCreated(func(window *mygo.Window) {
		window.Page().SetWindowOpenHandler(openExampleWindow)
	})
	mygo.App.WhenReady(func() {
		mygo.NewWindow(mygo.WindowOptions{
			URL:    "/",
			Width:  1200,
			Height: 850,
		})
	})
	if err := mygo.App.Run(); err != nil {
		log.Fatal(err)
	}
}

func openExampleWindow(request mygo.WindowOpenRequest) *mygo.WindowOptions {
	if !request.UserInitiated {
		return nil
	}
	target, err := url.Parse(request.URL)
	if err != nil || target.User != nil || target.Path != "/examples.html" {
		return nil
	}
	// WebView2 exposes the embedded frontend under an HTTP alias.
	local := (target.Scheme == "mygo" && target.Host == "localhost") ||
		(target.Scheme == "http" && target.Host == "mygo.localhost")
	if !local {
		return nil
	}
	// Open independently to preserve the link's noopener behavior in the WebView.
	target.Scheme, target.Host = "", ""
	go mygo.NewWindow(mygo.WindowOptions{
		URL:    target.String(),
		Width:  900,
		Height: 700,
	})
	return nil
}
