# Aster Works generation prompts

Generated with the built-in image generation tool on 25 November 2026. No external reference artwork was supplied. The final robot sheet received a transparency edit and the four connected robot silhouettes were extracted individually with alpha preserved.

## Map

Use case: stylized-concept
Asset type: production top-down 2D game environment, landscape 1536x1024.
Create an original orbital workshop called Aster Works, polished hand-painted game art with crisp ink edges, teal steel, warm ivory floor tiles, copper fixtures, plants, amber lamps. Strict orthographic overhead cutaway, no perspective distortion. Entire building visible with dark navy space around edges. NO text, no characters, no logos.
Exact navigable floorplan: a rectangular station divided into FOUR equal columns and FOUR equal rows of rooms. 16 rectangular rooms. Vertical open corridors at x=384,768,1152 pixels and horizontal open corridors at y=256,512,768 pixels. All corridors are 64 pixels wide and continuous, clearly lit pale gray floors. Room centers are x=192,576,960,1344 and y=128,384,640,896. Doors at center of each room edge connect to corridors. Each room has a broad EMPTY WALKABLE CENTRAL FLOOR; furniture confined to outer corners, never blocking doorways. Thin dark walls around rooms with wide door openings. At least 32px margin around whole station.
Row1: botanical lounge, planning studio, stockroom, power workshop.
Row2: first-aid lab, observatory, energy laboratory, fabrication bay.
Row3: assembly workshop, materials testing lab, greenhouse, mission control.
Row4: protective materials lab, signal studio, archive, docking lounge.
Rich small environmental details and cozy lived-in design, individually distinct room colors. Clear functional game floor geometry is paramount. No spaceship silhouette, circular cafeteria or existing game map references.

The actual generated corridor and doorway coordinates differ from the prompt. Collision rectangles follow the inspected output and are recorded in `public/assets/aster-layout.json`.

## Robot sheet

Use case: stylized-concept. Production 2D game character sprite sheet. FOUR original little workshop robots in one horizontal row, evenly spaced, each centered in its own quarter of a 1536x1024 transparent canvas. Entire bodies visible at equal scale, same ground baseline, generous transparent padding. Friendly angular service robots with separate square ivory monitor heads, TWO small amber circular LED eyes and small mouth, short antenna, visible mechanical elbow arms, trapezoidal torso with tool apron, jointed legs and broad rectangular boots. No helmets, visors, backpacks or astronaut suits. Polished hand-painted game rendering with crisp dark outlines and subtle shading. Three-quarter front view with visible top planes. Color variants left to right: teal apron, coral apron, ochre apron, sage apron. Each has a distinct tool accessory. Silhouettes must be visibly articulated robots distinct from existing game characters. Actual transparent background, no text, scenery, ground plane or shadows outside feet.

## Transparency edit

Edit the robot sprite sheet just generated. Keep the four robot designs and poses exactly, but remove ALL of the dark hazy background and ambient glows. Every pixel outside the robots must be fully transparent alpha=0. Keep sharp antialiased robot edges. NO ground shadows and NO glow. Four evenly spaced full-body robots on truly transparent canvas, same size and positions.
