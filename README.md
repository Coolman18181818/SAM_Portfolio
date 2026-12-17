# Sam · Lee Zhe Hui: Portfolio

My personal portfolio site. I'm a Computer Science (AI) student at Asia Pacific University (APU), looking for an AI / Software Engineer internship from **4 Jan to 23 Apr 2027** (16 weeks).

Instead of only describing my projects, the site lets visitors **try** them:

- **Plain-English UI Tester replay:** pick a test, guess PASS or FAIL, and watch an LLM agent's tool calls drive a mock Chrome window, step by step.
- **Cup Dodge:** my mini-game from the *Gourmet Bar* team game, ported from Python Arcade to the HTML canvas with the same rules and difficulty curve.
- **Image FX Challenge:** the Pillow filters from the same project, rewritten on raw pixels in JavaScript. Visitors match a target image to score.
- **WhatsApp relay demo:** shows why emoji are lost when ChromeDriver types characters outside the Unicode BMP, and how pasting through the clipboard fixes it.

## Tech

Plain HTML, CSS and JavaScript. No framework and no build step.

- Hero: two canvas layers. The cursor paints a fading mask that reveals the second world, plus parallax.
- Scroll story: a Seedance-generated video split into frames with ffmpeg and scrubbed by scroll position on a sticky canvas.
- Hero and story art: generated with Dreamina (Seedream 5.5 / Seedance 2.5) from my own photo.

## Run locally

```bash
python -m http.server 5173
# open http://localhost:5173
```

`slides.html` is my interview self-introduction deck (← → to move, F for fullscreen).

## Contact

leezhehui051104@gmail.com · [github.com/Coolman18181818](https://github.com/Coolman18181818)
