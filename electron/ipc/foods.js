const { Food } = require('../models');
const { handle, AppError, str, oneOf, oid } = require('./helpers');
const { generateJson } = require('./ai');
const { LIMITS, SOURCES, checkPer100, nameKey } = require('../foodRules');

function pickFood(p) {
  const name = str(p.name, { max: 80, required: true });
  const portion = Number(p.portionGrams);
  if (!Number.isFinite(portion) || portion < 1 || portion > 2000) throw new AppError('Portion must be 1 to 2000 g');
  let per100;
  try { per100 = checkPer100(p.per100); } catch (e) { throw new AppError(e.message); }
  return {
    name,
    nameKey: nameKey(name),
    preparation: str(p.preparation, { max: 80 }),
    portionGrams: portion,
    per100,
    source: oneOf(p.source, SOURCES),
  };
}

async function estimate(name) {
  const numbers = Object.keys(LIMITS);
  const schema = {
    type: 'OBJECT',
    properties: {
      isFood: { type: 'BOOLEAN' },
      preparation: { type: 'STRING' },
      ...Object.fromEntries(numbers.map((k) => [k, { type: 'NUMBER' }])),
    },
    required: ['isFood', 'preparation', ...numbers],
  };
  // Only the food name is sent: no weight, goals or other health details.
  const res = await generateJson(
    `Estimate typical nutrition PER 100 GRAMS of the edible portion of this food: ${JSON.stringify(name)}.
The user is in Sri Lanka, so read local dish names that way.
kcal is energy; protein, carbs and fat are grams; sodium is milligrams.
"preparation" is a few words stating what you assumed (for example "boiled, no salt").
If the text is not a food or drink, set isFood to false and all numbers to 0.`,
    schema
  );
  if (!res.isFood) throw new AppError('That does not look like a food or drink', 'AI_ERROR');
  try {
    return { preparation: String(res.preparation || '').slice(0, 80), per100: checkPer100(res) };
  } catch {
    throw new AppError('AI returned values that do not make sense. Try a clearer name or type them in.', 'AI_ERROR');
  }
}

function registerFoodHandlers() {
  handle('foods:list', async ({ userId }) => Food.find({ user: userId }).sort('nameKey').lean());
  handle('foods:estimate', async ({ payload }) => estimate(str(payload.name, { max: 80, required: true })));
  handle('foods:save', async ({ userId, payload }) => {
    const data = pickFood(payload);
    const id = payload.id ? oid(payload.id) : null;
    const clash = await Food.findOne({ user: userId, nameKey: data.nameKey }).select('_id').lean();
    if (clash && String(clash._id) !== id) throw new AppError('You already saved a food with that name');
    if (!id) return (await Food.create({ ...data, user: userId })).toObject();
    const food = await Food.findOneAndUpdate({ _id: id, user: userId }, { $set: data }, { new: true, runValidators: true }).lean();
    if (!food) throw new AppError('Food not found', 'NOT_FOUND');
    return food;
  });
  handle('foods:delete', async ({ userId, payload }) => {
    const r = await Food.deleteOne({ _id: oid(payload.id), user: userId });
    if (!r.deletedCount) throw new AppError('Food not found', 'NOT_FOUND');
    return { id: String(payload.id) };
  });
}

module.exports = { registerFoodHandlers, pickFood };
