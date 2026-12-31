# Start or Sit

A fantasy football tool that turns sportsbook player prop lines into projected fantasy points and tells you who to start.

**Live site:** https://yenteng11.github.io/start-or-sit/

## What it does

- Type player names to see the week's lines, a projection, a bust-to-boom range and a start or bench call
- Weekly rankings for QB, RB, WR, TE and flex
- PPR, half PPR and non-PPR, plus custom league scoring
- Opponents colored by how many points they allow to that position

## How the math works

1. **Remove the sportsbook margin** from each price to get a fair chance.
2. **Turn lines into averages.** Yards use a right-skewed (gamma) curve. Catches, passing touchdowns and interceptions use a Poisson model. Anytime touchdown odds become expected touchdowns.
3. **Simulate 8,000 games per player**, with a shared "good day / bad day" factor linking their stats. The average is the projection, and the 20th and 80th percentiles are bust and boom.
4. **Compare players** by how often each one outscores the others across the simulations.

The lines already reflect the opponent, so the matchup number is shown for information and isn't added to the projection by default.

## Files

| File | What it holds |
|---|---|
| `index.html` | Page and styles |
| `app.js` | Search, player cards, rankings, settings |
| `calc.js` | Odds, projection and simulation math |
| `players.js` | The week's player lines |
| `data.js` | Games, spreads, totals and points allowed by position |

Plain HTML, CSS and JavaScript, with no build step. Open `index.html` to run it.

## Data and limits

Lines, spreads and totals come from [ScoresAndOdds](https://www.scoresandodds.com/nfl/props), and points allowed from StatPro. They are saved copies, not a live feed. Kickers, defenses and fumbles aren't covered. This project isn't affiliated with either site.

Built with [Claude](https://claude.com).
