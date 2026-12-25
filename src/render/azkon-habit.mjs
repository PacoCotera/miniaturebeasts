// What an Azkon's habits (data/habit.mjs HAB_PLANT, HAB_LUMBER) change in her picture: standing firm keeps her watch's held pose through
// its tell and beats, and lumbering to the next fruit draws her walking when she steps toward her bush, as the Untuva's trundle does.
import { ROW_PLANT, ROW_LUMBER, habit_row } from '../data/habit.mjs';
import { trundling } from './untuva-nap.mjs';

export const is_firm = (pl, i) => habit_row(pl.cr_sp[i], pl.cr_hab[i]) === ROW_PLANT;
// Does a habit of hers walk her to her bush (the Untuva's trundle, the Azkon's lumbering)?
export const walks_to_bush = (pl, i) => trundling(pl, i) || habit_row(pl.cr_sp[i], pl.cr_hab[i]) === ROW_LUMBER;
