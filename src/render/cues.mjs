// What shows him the way over the place in the view, drawn after the place: the dotted trail to the haunt he follows (render/trail.mjs) and
// the edge cue of the map's target (render/edgecue.mjs). loaded: the page's files; cam: the place's camera.
import { trail_over } from './trail.mjs';
import { edgecue_over } from './edgecue.mjs';

export function cues_over(view, loaded, cam, game) {
  trail_over(view, loaded.mapart, cam, game);
  edgecue_over(view, loaded, game);
}
