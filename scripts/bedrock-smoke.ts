/**
 * One real Bedrock call through the same chooser the engine uses.
 *
 *   npm run bedrock:smoke
 *
 * Credentials come from the standard AWS chain (~/.aws/credentials, environment
 * variables, or an instance role). Set AWS_REGION and BETWEEN_MODEL to override
 * the defaults. Exit code 1 means the chooser fell back to the rules path, so
 * the Bedrock integration did not run.
 */
import { bedrockChooser } from '../src/chooser.ts'

const region = process.env.AWS_REGION ?? 'us-east-1'
const model = process.env.BETWEEN_MODEL ?? 'anthropic.claude-opus-5-5'

const choose = bedrockChooser({ region, model })
const result = await choose({
  household: 'Ahmad',
  prefs: [
    { key: 'thursday', value: 'Thursday afternoons are tight; prefer a swap over an unconditional favour.' },
    { key: 'evenings', value: 'Avoid driving after 8pm.' },
  ],
  options: [
    'Ask the Parks to take Thursday soccer; offer to take their Tuesday pickup.',
    'Ask the Chens to take Thursday soccer; they owe the Ahmads a favour.',
    'Ask the Lees to take Thursday soccer; offer nothing in return.',
  ],
  note: "The family needs cover for Maya's soccer run on Thursday at 5pm.",
})

console.log(JSON.stringify({ region, model, ...result }, null, 2))
if (result.source !== 'claude') {
  console.error('Bedrock chooser fell back to rules — check credentials, region and model access.')
  process.exit(1)
}
