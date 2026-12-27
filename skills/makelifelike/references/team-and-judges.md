# Building with a team and independent judges

Contents: 1 When to use this · 2 The shared brief · 3 Builders by domain · 4 Judges · 5 The rubric · 6 Rounds and stop rules · 7 What the user sees

## 1. When to use this

For large scenes (a street, a game level, a full interior, a film shot) one pass gives a better toy. What moves a scene from toy to convincing is specialists who each own one part, followed by critics who did not make it.

Use it when the agent environment supports subagents, the scene has four or more distinct kinds of content, and the user has accepted a longer run. Expect several rounds: one pass rarely gets past "better, but still a toy".

Do not use it for a single product, a small scene, or a quick fix. It costs many times the tokens and time of a single pass. Use cheaper models for judges where the platform allows: judging is looking and listing, not building.

If the user has not asked for subagents and the platform expects them to opt in, propose this approach and wait for a yes.

## 2. The shared brief

Every builder and judge gets the same brief. Write it before spawning anyone.

```
Scene: one paragraph. What it is, where, what time, what mood.
Reference: the photo or photos. Lens, camera height, sun direction.
Truths: specific observed details that must be right, from someone who knows the subject.
        Treat these as facts, not suggestions.
Units: 1 unit = 1 metre. Origin and axes. Ground at y = 0.
Light: the mood preset. One sun direction for everyone.
Colour pipeline: tone mapper, exposure. Nobody changes these.
Target device and tier. Frame budget per domain (draw calls, triangles, texture memory).
File layout: one module per domain, each exporting build(scene, shared).
Shared kit: realism-kit.js for materials, shadows, audit. No private copies.
Camera views the judges will use: three fixed views plus one close-up per domain.
```

The "truths" matter most. Generic polish does not make a place feel real; the right number plate format, the right shop sign lettering and the right wear pattern do.

## 3. Builders by domain

One builder per kind of content, each owning one file. A typical street or game split:

| Builder | Owns |
|---------|------|
| Hero | The main vehicle, product or character |
| Viewpoint | Cockpit, first-person hands, dashboard, anything close to the lens |
| Architecture | Buildings, facades, recesses, signage structure |
| Ground and green | Road, pavement, markings, kerbs, trees, terrain |
| Shops and props | Stalls, furniture, signs, wires, clutter |
| Traffic | Other vehicles |
| People and animals | Figures, crowds, animals |
| Lighting and look (one, not per domain) | Sun, sky, shadows, haze, grade. The only one who touches global settings |
| Integration | Assembles modules, fixes overlaps, holds the frame budget |

Rules for builders:

- Build to real dimensions from the brief, bevel edges, use the shared materials.
- Stay inside the domain's budget. Instance repeats.
- Everything must attach to something: a sign to a wall, a hand to a handle, a blind to a window.
- Return the module, three screenshots from the fixed views, and a list of known weaknesses.

## 4. Judges

A judge is a **fresh** agent each round, with no knowledge of how the scene was built or what earlier judges said. It sees only screenshots, the reference and the brief. Makers forgive their own work; a new viewer sees what a first-time viewer will see.

Judge prompt:

```
You are judging whether a rendered scene could pass as a photograph.
You have: the brief, the reference photo, and screenshots from fixed views.
You did not build this. Be strict. Do not praise.

1. Compare each screenshot with the reference in this order:
   greyscale values, shadow direction and softness, light colour against shadow colour,
   materials, fine detail.
2. List the defects you can see. State each as a physical fact about a named thing
   in a named view:
     "View 2: the rider's hands float above the handlebars."
     "View 1: the cow has a smooth clay body with no hair, folds or visible eye."
     "View 3: the bamboo blinds hang in empty sky, attached to nothing."
   Not: "the lighting could be more realistic."
3. Rank the defects by how quickly a viewer would notice them.
4. Answer the 13 yes/no questions in troubleshooting.md section 8.
5. Give a score from 1 to 10 using the rubric, and one sentence on what stops it
   scoring one point higher.
```

Three judge viewpoints worth rotating between rounds: a photographer (light, exposure, lens), someone who knows the subject in real life (the truths), and a technical artist (materials, contact, seams, aliasing).

## 5. The rubric

| Score | Meaning |
|-------|---------|
| 1 to 2 | Primitive shapes, flat colour, no shadows |
| 3 to 4 | Recognisable, lit, shadowed, but reads as a toy or an old game |
| 5 | A clean modern real-time render. Nobody mistakes it for a photo |
| 6 | Convincing at thumbnail size. Falls apart at full size |
| 7 | Convincing at full size for a first glance. A careful viewer finds faults in seconds |
| 8 | A careful viewer needs time to find faults. Real-time scenes with scanned assets and baked light reach this |
| 9 | Passes as a photograph to most viewers. Usually needs path tracing and scanned assets |
| 10 | Indistinguishable from a photograph under scrutiny |

Procedural real-time scenes usually top out at 5 to 7. Tell the user that at the start. This skill's own demo scene (`assets/starter.html`, final stage) was scored 5 by an independent judge, up from 2 at stage 0.

## 6. Rounds and stop rules

1. Builders build. Integration assembles. Lighting and look sets the frame.
2. A fresh judge lists and ranks defects.
3. The lead routes each defect to its owner. Each owner fixes only its top defects, then re-captures.
4. A new judge. Repeat.

Stop when any of these is true:

- The score has not risen for two rounds.
- The remaining defects need assets, a renderer or a tier the project does not have.
- The agreed time or token budget is spent.
- The target score is reached.

Keep every round's screenshots and judge report. A regression is caught by comparing with the previous round, not by memory.

## 7. What the user sees

Report at the end, plainly:

- Before and after, from the same fixed views.
- The final judge's score and the top three remaining defects, in the judge's words.
- Why each remaining defect was not fixed (asset limit, tier limit, renderer limit, budget).
- Measured frame rate on the device tested, or a clear statement that it was not measured on a real device.
- Which screenshots are from a cinema-mode capture and which are from the live scene.
