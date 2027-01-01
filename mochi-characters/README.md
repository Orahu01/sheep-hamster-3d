# もちもち癒やし系 3Dキャラクターモデル集（独立移植パック）

完全オリジナルの「もちもちした癒やし系3Dキャラクター」4体を、**ゲーム本体から完全に独立した汎用3Dアセット（glTF 2.0 `.glb` + 制御モジュール + 単体Webビューワー）**としてまとめたパッケージです。  
他のThree.jsゲーム、Unity、Godot、Blenderなどへフォルダごと／`.glb`単体でそのまま移植して使えます。

## 収録キャラクター（全4体）

| ID | 名前 | モチーフ | 頭部のワンポイント | GLBファイル |
| --- | --- | --- | --- | --- |
| `mochifuku` | **いちごもちふく** | 和菓子・スイーツ系（桜ピンクいちご大福） | つやつや苺ベリー＋双葉ヘタ | `models/mochifuku.glb` |
| `mitaran` | **バタみたらん** | 和菓子・スイーツ系（焼きみたらしだんご） | とろけかけ角切りバター＋ミント葉 | `models/mitaran.glb` |
| `yukimaru` | **ベリーゆきまる** | 森の小動物系（まんまるシマエナガ） | 赤い木の実（ベリー2粒）＋若葉 | `models/yukimaru.glb` |
| `kororisu` | **どんぐりころりす** | 森の小動物系（シナモン森リス） | 編み目どんぐり帽子＋若葉 | `models/kororisu.glb` |

> **オリジナル設計チェック（著作権配慮）**  
> 全モデルとも「グレーのハムスター」「白いお米の着ぐるみ」「腰に巻いた緑の海苔」の要素は一切使用していません。

---

## 共通3Dモデル仕様（他ゲーム移植向け）

- **形式**: glTF 2.0 Binary (`.glb`) — テクスチャ・マテリアル・モーフターゲット・基本アニメーションを1ファイルに完全内蔵（外部画像不要）
- **座標系**: 右手系 Y-Up / 正面 `+Z`
- **原点（ピボット）**: 足元の底面中央 `(0, 0, 0)`（そのまま床・地面に接地できます）
- **基準サイズ**: 本体高さ 約 `1.0` ユニット（頭ワンポイント含め 約 `1.18〜1.28` ユニット）

### 共通モーフターゲット（BlendShapes）

全キャラクターの顔・ボディパーツに同一名のモーフターゲットを実装しています。

| モーフ名 | 値 | 役割 |
| --- | --- | --- |
| `blink` | `0.0 〜 1.0` | 両目の瞬き（自動でハイライトも収納されチラつきなし） |
| `mouthOpen` | `0.0 〜 1.0` | 口パクパク・リップシンク（口内のピンク舌／シマエナガは上下くちばし開閉） |
| `happy` | `0.0 〜 1.0` | 喜び表情（にっこり弧目 `◠ ◠`・頬アップ・笑顔） |
| `sleepy` | `0.0 〜 1.0` | 眠い表情（半目まぶた・たれ眉・小さな眠り口） |
| `pout` | `0.0 〜 1.0` | すねる表情（ぷっくり頬・下がり眉・への字口） |
| `squish` | `0.0 〜 1.0` | もちもち弾力（足元固定でぷにっと縮んで横に広がる） |

### 内蔵アニメーションクリップ（glTF Animations）

Blender / Unity / Godot / Three.js `AnimationMixer` でそのまま再生できます。

- `Idle_Breath_Blink` — もちもち呼吸＋自然な瞬き＋手足ゆらゆら
- `Talk_PakuPaku` — 口パクパクおしゃべり＋うなずき＋瞬き
- `Expr_Happy` — 喜び表情＋うきうきバウンド
- `Expr_Sleepy` — 眠い表情＋うとうとこっくり揺れ
- `Expr_Pout` — すねる表情＋ぷいっと首かしげ

---

## 他ゲームへの移植方法

### 1. Three.js で使う（`controller.js` 同梱）

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MochiCharacterController } from './controller.js';

const loader = new GLTFLoader();
const gltf = await loader.loadAsync('./models/mochifuku.glb');
scene.add(gltf.scene);

const ctrl = new MochiCharacterController(gltf.scene);
ctrl.setExpression('happy');     // 'normal' | 'happy' | 'sleepy' | 'pout'
ctrl.setAutoBlink(true);         // 自動瞬きON
ctrl.setTalking(true);           // 口パクパクON
ctrl.triggerSquish(1.0);         // タップ時のもちもち弾力

// 毎フレーム更新 (deltaSeconds)
function tick(dt) {
  ctrl.update(dt);
}
```

### 2. Unity / Godot / Blender で使う

- `models/*.glb` をそのままプロジェクトへドラッグ＆ドロップしてください。
- **Unity**: `SkinnedMeshRenderer` / `MeshRenderer` の BlendShapes（`blink`, `mouthOpen`, `happy`, `sleepy`, `pout`, `squish`）または同梱の AnimationClip を直接制御できます。
- **Godot**: インポート後に各 `MeshInstance3D` の `blend_shapes/blink`、`blend_shapes/mouthOpen` や `AnimationPlayer` から制御できます。
- **Blender**: `File > Import > glTF 2.0 (.glb)` で Shape Keys と Action 込みで読み込めます。

---

## 単体Webビューワー＆モデル再生成

- **単体Webビューワー**: `mochi-characters/index.html`（単体表示・全員集合・スタジオ／島／お家シーン背景・瞬き・口パクパク・4表情切替・GLB個別ダウンロード対応）
- **GLB再生成スクリプト**:
  ```bash
  node mochi-characters/scripts/build-models.mjs
  ```
