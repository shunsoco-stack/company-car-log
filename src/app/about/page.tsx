import Link from "next/link";
import { Icon, PageHeading, Panel } from "@/components/ui";

export default function Page() {
  return (
    <div className="stack">
      <PageHeading
        title="デモについて"
        description="架空の事業所「青葉設備」の社用車を管理するデモです。"
      />
      <Panel className="stack utility-panel">
        <h2>くるまノートでできること</h2>
        <ol className="steps-list">
          <li>
            <strong>予約表で空きを確認</strong>
            <p className="muted">車両と日時を選び、利用者・目的を入力して予約します。</p>
          </li>
          <li>
            <strong>帰着したら走行を記録</strong>
            <p className="muted">出発・帰着時のメーター、給油、車両の異常などを記録します。</p>
          </li>
          <li>
            <strong>履歴・集計を確認</strong>
            <p className="muted">車両ごとの履歴や期間別の集計を表示し、CSV で書き出せます。</p>
          </li>
        </ol>
        <div>
          <Link className="button button-primary" href="/">
            <Icon name="calendar" size={18} />
            予約表を見る
          </Link>
        </div>
      </Panel>
      <Panel className="stack utility-panel">
        <h2>データの保存先</h2>
        <p>
          車両・予約・走行記録は、利用中のブラウザーに保存されます。別の端末へ移すときやブラウザーのデータを消去する前には、バックアップ画面から
          JSON を保存できます。
        </p>
        <div>
          <Link className="button button-secondary" href="/backup">
            <Icon name="download" size={18} />
            バックアップを開く
          </Link>
        </div>
      </Panel>
    </div>
  );
}
