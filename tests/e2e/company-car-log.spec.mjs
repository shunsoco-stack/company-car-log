import { expect, test } from "@playwright/test";

const demoTime = new Date("2026-12-01T03:00:00Z");
const vehicleName = "運用予備車";

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(demoTime);
});

async function expectNoPageOverflow(page) {
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    )
    .toBeLessThanOrEqual(0);
}

async function addVehicle(page) {
  await page.goto("/vehicles");
  await page.getByRole("button", { name: "車両を追加" }).click();
  await expectNoPageOverflow(page);
  await page.getByLabel("車両の呼び名").fill(vehicleName);
  await page.getByLabel("車両区分").fill("点検車");
  await page.getByLabel("燃料", { exact: true }).fill("軽油");
  await page.getByLabel("現在のメーター（km）").fill("1000");
  await page.getByRole("button", { name: "車両を登録" }).click();
  await expect(page.getByRole("heading", { name: vehicleName })).toBeVisible();
}

async function reserveVehicle(page, { purpose, start, end }) {
  await page.getByRole("link", { name: vehicleName + "を予約する" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "予約を作成" })).toBeVisible();
  await expect(
    page.getByRole("combobox", { name: "車両", exact: true }).locator("option:checked"),
  ).toHaveText(vehicleName);
  await expectNoPageOverflow(page);
  await page.getByLabel("予約者").fill("点検担当");
  await page.getByLabel("出発日時").fill(start);
  await page.getByLabel("返却予定日時").fill(end);
  await page.getByLabel("利用目的").fill(purpose);
  await page.getByLabel("行き先").fill("南倉庫");
  await page.getByRole("button", { name: "予約を保存" }).click();
  await expect(page.getByRole("heading", { level: 1, name: purpose })).toBeVisible();
}

test("モバイルで主要画面を開き、予約表を枠内でスクロールできる", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.getByRole("heading", { level: 1, name: "予約表" })).toBeVisible();

  const schedule = page.getByRole("region", { name: "車両別予約表" });
  await expect
    .poll(() => schedule.evaluate((element) => element.scrollWidth - element.clientWidth))
    .toBeGreaterThan(0);
  await schedule.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => schedule.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  await expectNoPageOverflow(page);
  await page.setViewportSize({ width: 375, height: 844 });
  await expectNoPageOverflow(page);

  const dayButton = page.getByRole("button", { name: "日", exact: true });
  await dayButton.click();
  await expect(dayButton).toHaveAttribute("aria-pressed", "true");
  const tapArea = await page.getByRole("button", { name: "次の日" }).boundingBox();
  expect(tapArea?.width).toBeGreaterThanOrEqual(44);
  expect(tapArea?.height).toBeGreaterThanOrEqual(44);

  await page.getByRole("link", { name: "車両", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "車両一覧" })).toBeVisible();
  await expectNoPageOverflow(page);
  await page.getByRole("link", { name: "集計", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "走行集計" })).toBeVisible();
  await expectNoPageOverflow(page);

  const more = page.getByRole("button", { name: "その他" });
  await more.focus();
  await page.keyboard.press("Enter");
  await expect(more).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(more).toBeFocused();
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "バックアップ", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "バックアップ" })).toBeVisible();
  await expectNoPageOverflow(page);

  await more.click();
  await page.getByRole("link", { name: "デモについて" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "デモについて" })).toBeVisible();
  await expectNoPageOverflow(page);
});

test("車両を登録し、状態を編集して一覧を絞り込める", async ({ page }) => {
  await addVehicle(page);
  await page.getByRole("link", { name: vehicleName + "の詳細・走行履歴" }).click();
  await expect(page.getByRole("heading", { level: 1, name: vehicleName })).toBeVisible();
  await page.getByRole("button", { name: "車両情報を編集" }).click();
  await page.getByRole("combobox", { name: "状態", exact: true }).selectOption("maintenance");
  await page.getByRole("button", { name: "変更を保存" }).click();
  await expect(page.getByText("整備中", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "この車両を予約" })).toHaveCount(0);
  await expectNoPageOverflow(page);

  await page.getByRole("link", { name: "車両一覧へ戻る" }).click();
  await page.getByRole("combobox", { name: "車両の状態" }).selectOption("active");
  await expect(page.getByRole("heading", { name: vehicleName })).toHaveCount(0);
  await page.getByRole("combobox", { name: "車両の状態" }).selectOption("maintenance");
  await expect(page.getByRole("heading", { name: vehicleName })).toBeVisible();
});

test("予約を作成・編集し、取り消し確認を経て状態が変わる", async ({ page }) => {
  await addVehicle(page);
  await reserveVehicle(page, {
    purpose: "倉庫の棚卸し",
    start: "2026-12-02T09:00",
    end: "2026-12-02T10:30",
  });
  await expect(page.getByText("予約済み", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "編集", exact: true }).click();
  await page.getByLabel("利用目的").fill("備品の棚卸し");
  await page.getByRole("button", { name: "変更を保存" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "備品の棚卸し" })).toBeVisible();

  const cancelButton = page.getByRole("button", { name: "予約を取り消す" });
  await cancelButton.click();
  const confirmation = page.getByRole("dialog", { name: "この予約を取り消しますか？" });
  await expect(confirmation).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(confirmation).toHaveCount(0);
  await expect(page.getByText("予約済み", { exact: true })).toBeVisible();
  await expect(cancelButton).toBeFocused();

  await cancelButton.click();
  await confirmation.getByRole("button", { name: "取り消す", exact: true }).click();
  await expect(page.getByText("取消済み", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("取消済み", { exact: true })).toBeVisible();
});

test("未記録の返却から走行と給油を記録し、編集中の古いメーターを保存しない", async ({
  page,
  context,
}) => {
  await addVehicle(page);
  await reserveVehicle(page, {
    purpose: "資材の運搬",
    start: "2026-12-01T09:00",
    end: "2026-12-01T10:30",
  });
  await expect(page.getByText("走行未記録", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: vehicleName, exact: true }).click();
  await page.getByRole("button", { name: "車両情報を編集" }).click();
  await expect(page.getByLabel("現在のメーター（km）")).toHaveValue("1000");

  const tripPage = await context.newPage();
  await tripPage.clock.setFixedTime(demoTime);
  await tripPage.goto("/");
  const unrecorded = tripPage.getByRole("listitem").filter({ hasText: "資材の運搬" });
  await unrecorded.getByRole("link", { name: "走行を記録" }).click();
  await expect(tripPage.getByRole("heading", { name: "走行を記録する" })).toBeVisible();
  await expectNoPageOverflow(tripPage);
  await expect(tripPage.getByLabel("出発時のメーター（km）")).toHaveValue("1000");
  await tripPage.getByLabel("帰着時のメーター（km）").fill("1037");
  await tripPage.getByRole("combobox", { name: "給油", exact: true }).selectOption("yes");
  await tripPage.getByLabel("給油量（L）").fill("12.35");
  await tripPage.getByLabel("給油金額（円）").fill("1900");
  await tripPage.getByRole("button", { name: "走行記録を保存" }).click();
  await expect(tripPage.getByRole("heading", { level: 1, name: "走行記録" })).toBeVisible();
  await expect(tripPage.getByText("37 km", { exact: true })).toBeVisible();
  await expect(tripPage.getByText("12.35 L", { exact: true })).toBeVisible();
  await expect(tripPage.getByText("1,900 円", { exact: true })).toBeVisible();
  await expectNoPageOverflow(tripPage);
  await tripPage.getByRole("link", { name: "予約の詳細へ" }).click();
  await expect(tripPage.getByText("記録済み", { exact: true })).toBeVisible();
  await tripPage.getByRole("link", { name: "予約表へ戻る" }).click();
  await expect(tripPage.getByRole("heading", { level: 1, name: "予約表" })).toBeVisible();
  await expect(unrecorded).toHaveCount(0);

  await expect(page.getByText("37 km", { exact: true })).toBeVisible();
  await page.getByLabel("車両の呼び名").fill("運用予備車・南倉庫");
  await page.getByRole("button", { name: "変更を保存" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "運用予備車・南倉庫" })).toBeVisible();
  await expect(page.getByText("1,037 km", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("1,037 km", { exact: true })).toBeVisible();
});

test("不正なバックアップで保存を失わず、デモ初期化後に書き出したデータを復元できる", async ({
  page,
}) => {
  await addVehicle(page);
  await page.goto("/backup");
  const fileInput = page.getByLabel("バックアップを読み込む（JSON）");
  const downloadButton = page.getByRole("button", { name: "JSON をダウンロード" });
  const downloaded = page.waitForEvent("download");
  await downloadButton.click();
  const download = await downloaded;
  const chunks = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk);
  const backup = Buffer.concat(chunks);
  expect(JSON.parse(backup.toString("utf8")).vehicles).toEqual(
    expect.arrayContaining([expect.objectContaining({ name: vehicleName })]),
  );

  await fileInput.setInputFiles({
    name: "破損.json",
    mimeType: "application/json",
    buffer: Buffer.from("{"),
  });
  await expect(page.getByRole("main").getByRole("alert")).toContainText("JSON");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/vehicles");
  await expect(page.getByRole("heading", { name: vehicleName })).toBeVisible();

  await page.goto("/backup");
  await page.setViewportSize({ width: 390, height: 480 });
  await page.getByRole("button", { name: "デモデータに戻す", exact: true }).click();
  const reset = page.getByRole("dialog", { name: "デモデータに戻しますか？" });
  await expect(reset).toBeVisible();
  await expectNoPageOverflow(page);
  await reset.getByRole("button", { name: "デモデータで上書き" }).click();
  await expect(page.getByText("デモデータに戻しました。", { exact: true })).toBeVisible();
  await page.goto("/vehicles");
  await expect(page.getByRole("heading", { level: 1, name: "車両一覧" })).toBeVisible();
  await expect(page.getByRole("heading", { name: vehicleName })).toHaveCount(0);

  await page.goto("/backup");
  await fileInput.setInputFiles({
    name: download.suggestedFilename(),
    mimeType: "application/json",
    buffer: backup,
  });
  const restore = page.getByRole("dialog", { name: "バックアップで上書きしますか？" });
  await expect(restore).toBeVisible();
  await restore.getByRole("button", { name: "上書きして復元" }).click();
  await expect(page.getByText("バックアップを復元しました。", { exact: true })).toBeVisible();
  await page.goto("/vehicles");
  await expect(page.getByRole("heading", { name: vehicleName })).toBeVisible();
});

test("データにない ID と ID が空の詳細画面に戻る操作がある", async ({ page }) => {
  for (const [path, heading] of [
    ["/vehicles/missing-vehicle", "車両が見つかりません"],
    ["/reservations/detail?id=missing-reservation", "予約が見つかりません"],
    ["/trips/detail", "走行記録が見つかりません"],
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await expect(page.getByRole("link", { name: /へ戻る$/ })).toBeVisible();
    await expectNoPageOverflow(page);
  }
});
