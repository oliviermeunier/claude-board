import { test } from 'node:test'
import assert from 'node:assert/strict'
import { orderTabs } from '../app/utils/tabs'

const OTHERS = '__autres__'

test('orderTabs : onglets alphabétiques, « Autres » en dernier', () => {
  assert.deepEqual(orderTabs(['nse', OTHERS, 'brief', 'marey'], [], OTHERS), ['brief', 'marey', 'nse', OTHERS])
})

test('orderTabs : les onglets demandés passent en tête, dans l\'ordre donné', () => {
  assert.deepEqual(
    orderTabs(['alpha', 'nse', 'brief', OTHERS, 'veille'], ['veille', 'brief'], OTHERS),
    ['veille', 'brief', 'alpha', 'nse', OTHERS],
  )
})

test('orderTabs : un onglet demandé sans note n\'apparaît pas', () => {
  assert.deepEqual(orderTabs(['nse', 'alpha'], ['brief'], OTHERS), ['alpha', 'nse'])
})

test('orderTabs : un onglet listé deux fois ne sort qu\'une fois', () => {
  assert.deepEqual(orderTabs(['nse', 'brief'], ['brief', 'brief'], OTHERS), ['brief', 'nse'])
})
