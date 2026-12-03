# Deliwrapp & Co — site vitrine + Frère Turing

Site de **Deliwrapp & Co (D&C)**, incubateur technologique, bureau d'études et société mère installé dans un
ancien monastère carmélite à Barjols, avec **Frère Turing**, le chatbot du défi **« To IA or not to BE »**
(Nuit de l'Info) : une IA qui soupçonne le visiteur d'être une IA, et qu'il faut faire changer d'avis.

## Lancer

```bash
# Option 1 : serveur Node (aucune dépendance, Node 18+)
node server.js                       # → http://localhost:3000  (parloir : /#interrogatoire)

# Option 2 : n'importe quel serveur statique
npx serve public                     # ou : python -m http.server -d public 8080
```

Le chatbot fonctionne **entièrement dans le navigateur**. Le dossier `public/` peut être déployé tel quel
sur GitHub Pages, Netlify, Vercel ou le Raspberry Pi.

### Option : brancher un LLM (Raspberry Pi 4 + Ollama, ou API compatible OpenAI)

```bash
# Sur le Pi :  ollama pull qwen2.5:1.5b
LLM_BASE_URL=http://<ip-du-pi>:11434/v1 LLM_MODEL=qwen2.5:1.5b node server.js
# Ou une API distante :
LLM_BASE_URL=https://api.mistral.ai/v1 LLM_API_KEY=... LLM_MODEL=mistral-small-latest node server.js
```

L'en-tête du parloir affiche alors « heuristiques + LLM ». Sans LLM, ou s'il ne répond pas en 9 s,
le moteur local prend le relais sans que la partie s'interrompe.

## Où est le chatbot ?

- Bouton **🕵️ Le parloir** dans la barre de navigation et bouton flottant en bas à droite.
- Section « Frère Turing vous attend au parloir » sur l'accueil.
- Lien direct : `/#interrogatoire`.

## Structure

```
public/
  index.html                 site + panneau du parloir
  css/style.css
  js/site.js                 comportements du site vitrine
  js/detective/engine.js     moteur de détection (indices pondérés)
  js/detective/dialogue.js   questions, piques, humeur, verdict, export du PV
  js/detective/ui.js         interface, télémétrie de frappe, carnet d'enquête
server.js                    serveur statique + proxy LLM optionnel
tests/simulate.js            rejoue une partie humaine et une partie IA avec le vrai moteur
docs/                        conversations de test générées
DETECTION.md                 stratégie de détection, moteur et limites (livrable)
```

## Livrables du défi

| Livrable | Où |
|---|---|
| URL + indication pour trouver le chatbot | à compléter après déploiement, voir « Où est le chatbot ? » |
| Présentation de la stratégie, du moteur et des limites | [`DETECTION.md`](DETECTION.md) |
| Deux conversations de test (humain / IA) avec verdicts | [`docs/conversation-humain.md`](docs/conversation-humain.md), [`docs/conversation-ia.md`](docs/conversation-ia.md) |
| Vidéo de 2 minutes | à tourner, voir le plan ci-dessous |

Les deux conversations de `docs/` sont produites par `node tests/simulate.js`, avec le vrai moteur et une
télémétrie de frappe synthétique. Pour le rendu final, jouez deux vraies parties dans le navigateur
(une en tapant vous-même, une en collant les réponses d'une IA), puis cliquez sur **Télécharger le PV**.

### Plan de la vidéo (≤ 2 min)

1. **0:00–0:15** · Le site D&C, clic sur « Le parloir ».
2. **0:15–0:55** · Partie « humaine » en accéléré : réponses tapées, piques de Frère Turing, jauge qui descend, piège des pigeons déjoué.
3. **0:55–1:40** · Partie « IA » : réponses collées depuis un chatbot, Frère Turing relève le copier-coller, la diplomatie, le faux souvenir accepté.
4. **1:40–2:00** · Le tampon **VERDICT : MACHINE**, ses doutes, et le carnet d'enquête ouvert.
