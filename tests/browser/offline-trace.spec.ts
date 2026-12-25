import {pathToFileURL} from 'node:url';
import {expect,test} from '@playwright/test';

test('offline trace uses correct call-count wording and retains filter semantics', async ({page}) => {
  await page.goto(pathToFileURL('docs/try-it.html').href);
  const basis = page.locator('#basis');
  await expect(basis).toHaveText('1 successful call out of 1 completed call');
  await page.getByLabel('Trace scenario').selectOption({label:'Simulate failed lookup'});
  await expect(basis).toHaveText('0 successful calls out of 1 completed call');
  await page.getByRole('button',{name:'Start',exact:true}).click();
  await expect(basis).toHaveText('0 successful calls out of 1 completed call');
  await page.getByLabel('Trace scenario').selectOption({label:'Simulate no finish'});
  await expect(basis).toHaveText('No successes or failures to count. Rate and latency are unavailable.');
  expect(await page.evaluate(() => {
    const format = (globalThis as unknown as {completedCallBasis: (success:number,total:number)=>string}).completedCallBasis;
    return [format(1,2), format(2,3), format(0,3)];
  })).toEqual(['1 successful call out of 2 completed calls','2 successful calls out of 3 completed calls','0 successful calls out of 3 completed calls']);
});
