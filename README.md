# Surf portfolio

The portfolio of Shyamu Korwa, multidisciplinary designer, as a pixel-art surfing game.

The surfer follows the mouse pointer. Point behind the surfer to turn back, point at the surfer to wait, and click to boost. R restarts. The arrow keys and space also work. On a phone, hold either side of the surfer to steer.

It is plain HTML, CSS and JavaScript with no build step. To run it, serve this folder:

```
python3 -m http.server 4173
```

All the text and the order of the stops are in `data.js`. The larger case-study images load from shyamukorwa.in.

After changing a `.js` or `.css` file, change its `?v=` tag in `index.html` too, so returning visitors get the new file instead of a saved old one.
