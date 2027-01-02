-- What the app may do with a photo: add it, say how its cleaning went, and delete it. Never change whose
-- it is or what it is for.
GRANT INSERT, DELETE ON app.photos TO rti_app;
--> statement-breakpoint
GRANT UPDATE (status, width, height, bytes, blur_data, phash, has_camera_exif, gps_suggestion, ready_at,
  erased_at, updated_at) ON app.photos TO rti_app;
--> statement-breakpoint
-- The privacy policy, version 4: what happens to photos and to where they were taken. The rest is
-- version 3, and it is still a draft until a lawyer has read it (build step 9.6).
INSERT INTO app.legal_texts (kind, version, locale, body) VALUES ('privacy', 4, 'en', $text$Omar Senhaji Malih, a private person in France, is responsible for your data on Samepins (samepins.com). Write to sen0mar@outlook.com about anything on this page.

## What we keep, and why

- Your name, email address, language, and the date you accepted the Terms: to give you the account you asked for (our contract with you).
- Your password, only as a hash: a code that lets us check it but not read it.
- If you buy: the country you live in, and the countries your connection and your card are from, because we only sell in the European Union and VAT depends on it; what you bought, when and for how much; the words you accepted about your right of withdrawal, and when; and a note that we emailed your receipt (our contract with you, and the law on accounts and tax). For a guide with places for adults, also your date of birth.
- If you sell: your date of birth, to check that you are 18 or older; the country you live in; the date you accepted the seller agreement; and the number of your Stripe account and whether it can take payments (our contract with you).
- If you add photos: smaller copies of them, from which everything hidden in the file is removed (where and when the photo was taken, the camera, and the rest). We delete the file you sent as soon as the copies are made, or within two days if something goes wrong (our contract with you).
- Where a photo was taken, if its file says so: we use it for 24 hours at most, and only to suggest to you, and to nobody else, where to put the pin. After that, it is only left in our backups, until they go too. It is never in the copies that other people see (our contract with you).
- Two facts about each photo: a fingerprint of the picture, a number that says what it looks like, and whether the file named a camera. We use them to find guides that copy someone else’s photos (our legitimate interest, and that of our sellers).
- Your sessions: when you signed in, and the type of browser you used. A session ends after 30 days without a visit.
- Counters of attempts to sign in, made from your email and network address in a form we can’t read back: to stop people who guess passwords (our legitimate interest in keeping accounts safe).
- Technical logs of requests, with your account number but without your name, email or IP address: to find faults (our legitimate interest in a site that works).

We don’t sell your data, show ads, or follow you on other sites.

## Who helps us

- Amazon Web Services: servers, database, photos and backups in Ireland, delivery of the pages and photos, and our emails.
- Stripe, if you buy: takes the payment. We give it your email address, the guide and its price, the number of your account here, and where you live and connect from. You give it your card on its own page, and we never see the number. Buyers pay the seller directly, so the seller can see all of this in their own Stripe account, except your card number.
- Stripe, if you sell: checks who you are and pays you. We give it the number of your account here and your country. You give it your other details on its own pages, under its own privacy policy, and we don’t copy them to Samepins.
- Cloudflare (Turnstile): checks that a person, not a robot, fills in the sign-in forms. It sees your IP address and details of your browser.
- Have I Been Pwned: tells us if a password was in a known leak. It only gets the first 5 characters of a hash, never your password or your email.
- Sentry (in the EU) and Grafana Cloud: reports of errors and technical logs, without your name or email.

Some of these companies are American. When data leaves the European Union, it is under the EU-US Data Privacy Framework or the European Commission’s standard contracts.

## How long

- Your account: until you ask us to delete it.
- Your photos: until you delete them or your account. A photo in a guide that someone bought stays for its buyers, unless you or another person who can be recognised in it asks us to remove it.
- What you bought, and what you agreed to when you did: 10 years, as French law asks for accounts, even if you delete yours.
- Technical logs: 14 days.
- Backups: about 30 days, so deleted data disappears from them after that.

## Cookies

We only use what the site needs, so there is no cookie banner: a cookie that keeps you signed in, one that remembers for an hour that you accepted the Terms, and settings such as light or dark kept in your browser.

## Your rights

You can ask us to see your data, correct it, delete it, limit or refuse its use, or give you a copy to take elsewhere. Write to sen0mar@outlook.com: we answer within a month.

If our answer doesn’t satisfy you, you can complain to the CNIL (cnil.fr) or to the data protection authority of your country.$text$);
--> statement-breakpoint
INSERT INTO app.legal_texts (kind, version, locale, body) VALUES ('privacy', 4, 'es', $text$Omar Senhaji Malih, una persona particular en Francia, es responsable de tus datos en Samepins (samepins.com). Escribe a sen0mar@outlook.com para cualquier cosa sobre esta página.

## Qué guardamos y por qué

- Tu nombre, tu correo, tu idioma y la fecha en que aceptaste las Condiciones: para darte la cuenta que pediste (nuestro contrato contigo).
- Tu contraseña, solo como un «hash»: un código que nos permite comprobarla, pero no leerla.
- Si compras: el país en el que vives y los países de tu conexión y de tu tarjeta, porque solo vendemos en la Unión Europea y el IVA depende de ello; qué compraste, cuándo y por cuánto; el texto que aceptaste sobre tu derecho de desistimiento, y cuándo; y una nota de que te enviamos el recibo (nuestro contrato contigo, y la ley de contabilidad e impuestos). Para una guía con sitios para adultos, también tu fecha de nacimiento.
- Si vendes: tu fecha de nacimiento, para comprobar que tienes 18 años o más; el país en el que vives; la fecha en que aceptaste el contrato de venta; y el número de tu cuenta de Stripe y si puede recibir pagos (nuestro contrato contigo).
- Si añades fotos: copias más pequeñas de ellas, de las que se quita todo lo que el archivo esconde (dónde y cuándo se hizo la foto, la cámara y lo demás). Borramos el archivo que enviaste en cuanto están hechas las copias, o en dos días como máximo si algo falla (nuestro contrato contigo).
- Dónde se hizo una foto, si su archivo lo dice: lo usamos durante 24 horas como máximo, y solo para sugerirte a ti, y a nadie más, dónde poner el pin. Después solo queda en nuestras copias de seguridad, hasta que también se borran. Nunca está en las copias que ven otras personas (nuestro contrato contigo).
- Dos datos de cada foto: una huella de la imagen, un número que dice qué aspecto tiene, y si el archivo nombraba una cámara. Los usamos para encontrar guías que copian fotos de otra persona (nuestro interés legítimo y el de quienes venden).
- Tus sesiones: cuándo iniciaste sesión y el tipo de navegador que usaste. Una sesión termina tras 30 días sin visitas.
- Contadores de los intentos de iniciar sesión, hechos con tu correo y tu dirección de red de una forma que no podemos volver a leer: para frenar a quien adivina contraseñas (nuestro interés legítimo en proteger las cuentas).
- Registros técnicos de las peticiones, con el número de tu cuenta pero sin tu nombre, tu correo ni tu dirección IP: para encontrar fallos (nuestro interés legítimo en que el sitio funcione).

No vendemos tus datos, no mostramos publicidad y no te seguimos en otros sitios.

## Quién nos ayuda

- Amazon Web Services: servidores, base de datos, fotos y copias de seguridad en Irlanda, entrega de las páginas y las fotos, y nuestros correos.
- Stripe, si compras: cobra el pago. Le damos tu dirección de correo, la guía y su precio, el número de tu cuenta aquí, y dónde vives y desde dónde te conectas. Tu tarjeta se la das en su propia página, y nunca vemos el número. Quien compra paga directamente a quien vende, así que esa persona puede ver todo esto en su propia cuenta de Stripe, menos el número de tu tarjeta.
- Stripe, si vendes: comprueba quién eres y te paga. Le damos el número de tu cuenta aquí y tu país. Tus demás datos se los das en sus propias páginas, con su propia política de privacidad, y no los copiamos en Samepins.
- Cloudflare (Turnstile): comprueba que una persona, y no un robot, rellena los formularios de inicio de sesión. Ve tu dirección IP y datos de tu navegador.
- Have I Been Pwned: nos dice si una contraseña apareció en una filtración conocida. Solo recibe los 5 primeros caracteres de un hash, nunca tu contraseña ni tu correo.
- Sentry (en la UE) y Grafana Cloud: avisos de errores y registros técnicos, sin tu nombre ni tu correo.

Algunas de estas empresas son estadounidenses. Cuando los datos salen de la Unión Europea, es bajo el Marco de Privacidad de Datos UE-EE. UU. o los contratos tipo de la Comisión Europea.

## Cuánto tiempo

- Tu cuenta: hasta que nos pidas borrarla.
- Tus fotos: hasta que las borres o borres tu cuenta. Una foto de una guía que alguien compró se queda para sus compradores, salvo que tú u otra persona a la que se reconozca en ella nos pida quitarla.
- Lo que compraste, y lo que aceptaste al hacerlo: 10 años, como pide la ley francesa para la contabilidad, aunque borres tu cuenta.
- Registros técnicos: 14 días.
- Copias de seguridad: unos 30 días; después, los datos borrados desaparecen también de ellas.

## Cookies

Solo usamos lo que el sitio necesita, por eso no hay aviso de cookies: una cookie que mantiene tu sesión abierta, otra que recuerda durante una hora que aceptaste las Condiciones, y ajustes como el modo claro u oscuro guardados en tu navegador.

## Tus derechos

Puedes pedirnos ver tus datos, corregirlos, borrarlos, limitar su uso u oponerte a él, o recibir una copia para llevártela. Escribe a sen0mar@outlook.com: respondemos en un mes como máximo.

Si nuestra respuesta no te convence, puedes reclamar ante la CNIL (cnil.fr) o ante la autoridad de protección de datos de tu país.$text$);
--> statement-breakpoint
INSERT INTO app.legal_texts (kind, version, locale, body) VALUES ('privacy', 4, 'it', $text$Omar Senhaji Malih, una persona privata in Francia, è responsabile dei tuoi dati su Samepins (samepins.com). Scrivi a sen0mar@outlook.com per qualsiasi cosa su questa pagina.

## Cosa conserviamo e perché

- Il tuo nome, la tua email, la tua lingua e la data in cui hai accettato i Termini: per darti l’account che hai chiesto (il nostro contratto con te).
- La tua password, solo come «hash»: un codice che ci permette di verificarla, ma non di leggerla.
- Se compri: il paese in cui vivi e i paesi della tua connessione e della tua carta, perché vendiamo solo nell’Unione europea e l’IVA dipende da questo; cosa hai comprato, quando e a quanto; il testo che hai accettato sul tuo diritto di recesso, e quando; e una nota che ti abbiamo inviato la ricevuta (il nostro contratto con te, e la legge su contabilità e tasse). Per una guida con luoghi per adulti, anche la tua data di nascita.
- Se vendi: la tua data di nascita, per verificare che hai almeno 18 anni; il paese in cui vivi; la data in cui hai accettato il contratto di vendita; e il numero del tuo account Stripe e se può ricevere pagamenti (il nostro contratto con te).
- Se aggiungi foto: copie più piccole, da cui togliamo tutto quello che il file nasconde (dove e quando è stata scattata la foto, la fotocamera e il resto). Cancelliamo il file che hai inviato appena le copie sono pronte, o entro due giorni se qualcosa va storto (il nostro contratto con te).
- Dove è stata scattata una foto, se il suo file lo dice: lo usiamo per 24 ore al massimo, e solo per suggerire a te, e a nessun altro, dove mettere il pin. Dopo resta solo nei nostri backup, finché anche quelli vengono cancellati. Non è mai nelle copie che vedono le altre persone (il nostro contratto con te).
- Due dati su ogni foto: un’impronta dell’immagine, un numero che dice che aspetto ha, e se il file indicava una fotocamera. Li usiamo per trovare le guide che copiano le foto di qualcun altro (il nostro interesse legittimo e quello di chi vende).
- Le tue sessioni: quando hai fatto l’accesso e il tipo di browser usato. Una sessione finisce dopo 30 giorni senza visite.
- Contatori dei tentativi di accesso, ricavati dalla tua email e dal tuo indirizzo di rete in una forma che non possiamo rileggere: per fermare chi prova a indovinare le password (il nostro legittimo interesse a proteggere gli account).
- Registri tecnici delle richieste, con il numero del tuo account ma senza nome, email o indirizzo IP: per trovare i guasti (il nostro legittimo interesse a un sito che funziona).

Non vendiamo i tuoi dati, non mostriamo pubblicità e non ti seguiamo su altri siti.

## Chi ci aiuta

- Amazon Web Services: server, database, foto e backup in Irlanda, consegna delle pagine e delle foto, e le nostre email.
- Stripe, se compri: riceve il pagamento. Gli diamo il tuo indirizzo email, la guida e il suo prezzo, il numero del tuo account qui, e dove vivi e da dove ti colleghi. La carta la inserisci sulla sua pagina, e noi non ne vediamo mai il numero. Chi compra paga direttamente chi vende, quindi chi vende può vedere tutto questo nel proprio account Stripe, tranne il numero della tua carta.
- Stripe, se vendi: verifica chi sei e ti paga. Gli diamo il numero del tuo account qui e il tuo paese. Gli altri tuoi dati li inserisci sulle sue pagine, secondo la sua informativa sulla privacy, e non li copiamo su Samepins.
- Cloudflare (Turnstile): controlla che sia una persona, e non un robot, a compilare i moduli di accesso. Vede il tuo indirizzo IP e dati sul tuo browser.
- Have I Been Pwned: ci dice se una password è apparsa in una fuga di dati nota. Riceve solo i primi 5 caratteri di un hash, mai la tua password o la tua email.
- Sentry (nell’UE) e Grafana Cloud: segnalazioni di errori e registri tecnici, senza il tuo nome o la tua email.

Alcune di queste aziende sono americane. Quando i dati escono dall’Unione europea, avviene secondo il Data Privacy Framework UE-USA o i contratti tipo della Commissione europea.

## Per quanto tempo

- Il tuo account: finché non ci chiedi di cancellarlo.
- Le tue foto: finché non le cancelli o non cancelli il tuo account. Una foto in una guida che qualcuno ha comprato resta per i suoi acquirenti, a meno che tu o un’altra persona riconoscibile nella foto ci chieda di toglierla.
- Quello che hai comprato, e quello che hai accettato in quel momento: 10 anni, come chiede la legge francese per la contabilità, anche se cancelli il tuo account.
- Registri tecnici: 14 giorni.
- Backup: circa 30 giorni; dopo, i dati cancellati spariscono anche da lì.

## Cookie

Usiamo solo ciò che serve al sito, per questo non c’è un banner: un cookie che ti mantiene connesso, uno che ricorda per un’ora che hai accettato i Termini, e impostazioni come il tema chiaro o scuro salvate nel tuo browser.

## I tuoi diritti

Puoi chiederci di vedere i tuoi dati, correggerli, cancellarli, limitarne l’uso o opporti, o riceverne una copia da portare altrove. Scrivi a sen0mar@outlook.com: rispondiamo entro un mese.

Se la nostra risposta non ti soddisfa, puoi fare reclamo alla CNIL (cnil.fr) o all’autorità per la protezione dei dati del tuo paese.$text$);
--> statement-breakpoint
INSERT INTO app.legal_texts (kind, version, locale, body) VALUES ('privacy', 4, 'fr', $text$Omar Senhaji Malih, un particulier en France, est responsable de vos données sur Samepins (samepins.com). Écrivez à sen0mar@outlook.com pour toute question sur cette page.

## Ce que nous gardons, et pourquoi

- Votre nom, votre adresse e-mail, votre langue et la date à laquelle vous avez accepté les Conditions : pour vous fournir le compte que vous avez demandé (notre contrat avec vous).
- Votre mot de passe, uniquement sous forme de « hash » : un code qui permet de le vérifier, mais pas de le lire.
- Si vous achetez : le pays où vous vivez, et les pays de votre connexion et de votre carte, parce que nous ne vendons que dans l’Union européenne et que la TVA en dépend ; ce que vous avez acheté, quand et à quel prix ; le texte que vous avez accepté sur votre droit de rétractation, et quand ; et une note indiquant que nous vous avons envoyé votre reçu (notre contrat avec vous, et la loi sur la comptabilité et les impôts). Pour un guide avec des lieux pour adultes, aussi votre date de naissance.
- Si vous vendez : votre date de naissance, pour vérifier que vous avez 18 ans ou plus ; le pays où vous vivez ; la date à laquelle vous avez accepté le contrat de vente ; et le numéro de votre compte Stripe et s’il peut recevoir des paiements (notre contrat avec vous).
- Si vous ajoutez des photos : des copies plus petites, dont nous retirons tout ce que le fichier cache (où et quand la photo a été prise, l’appareil et le reste). Nous supprimons le fichier envoyé dès que les copies sont faites, ou sous deux jours si quelque chose échoue (notre contrat avec vous).
- L’endroit où une photo a été prise, si son fichier le dit : nous l’utilisons pendant 24 heures au maximum, et seulement pour vous suggérer, à vous et à personne d’autre, où placer le pin. Ensuite, il ne reste que dans nos sauvegardes, jusqu’à leur suppression. Cet endroit n’est jamais dans les copies que voient les autres (notre contrat avec vous).
- Deux informations sur chaque photo : une empreinte de l’image, un nombre qui dit à quoi elle ressemble, et si le fichier nommait un appareil. Elles nous servent à trouver les guides qui copient les photos de quelqu’un d’autre (notre intérêt légitime et celui des vendeurs).
- Vos sessions : le moment de la connexion et le type de navigateur utilisé. Une session se termine après 30 jours sans visite.
- Des compteurs des tentatives de connexion, tirés de votre e-mail et de votre adresse réseau sous une forme que nous ne pouvons pas relire : pour arrêter ceux qui devinent des mots de passe (notre intérêt légitime à protéger les comptes).
- Des journaux techniques des requêtes, avec le numéro de votre compte mais sans votre nom, votre e-mail ni votre adresse IP : pour trouver les pannes (notre intérêt légitime à avoir un site qui fonctionne).

Nous ne vendons pas vos données, nous n’affichons pas de publicité et nous ne vous suivons pas sur d’autres sites.

## Qui nous aide

- Amazon Web Services : serveurs, base de données, photos et sauvegardes en Irlande, envoi des pages et des photos, et de nos e-mails.
- Stripe, si vous achetez : encaisse le paiement. Nous lui donnons votre adresse e-mail, le guide et son prix, le numéro de votre compte ici, et où vous vivez et d’où vous vous connectez. Vous lui donnez votre carte sur sa propre page, et nous n’en voyons jamais le numéro. Les acheteurs paient directement le vendeur, qui peut donc voir tout cela dans son propre compte Stripe, sauf le numéro de votre carte.
- Stripe, si vous vendez : vérifie votre identité et vous paie. Nous lui donnons le numéro de votre compte ici et votre pays. Vous lui donnez vos autres informations sur ses propres pages, selon sa propre politique de confidentialité, et nous ne les copions pas sur Samepins.
- Cloudflare (Turnstile) : vérifie qu’une personne, et non un robot, remplit les formulaires de connexion. Il voit votre adresse IP et des informations sur votre navigateur.
- Have I Been Pwned : nous dit si un mot de passe figure dans une fuite connue. Il ne reçoit que les 5 premiers caractères d’un hash, jamais votre mot de passe ni votre e-mail.
- Sentry (dans l’UE) et Grafana Cloud : rapports d’erreurs et journaux techniques, sans votre nom ni votre e-mail.

Certaines de ces entreprises sont américaines. Quand des données quittent l’Union européenne, c’est dans le cadre du Data Privacy Framework UE-États-Unis ou des contrats types de la Commission européenne.

## Combien de temps

- Votre compte : jusqu’à ce que vous demandiez sa suppression.
- Vos photos : jusqu’à ce que vous les supprimiez, ou votre compte. Une photo d’un guide que quelqu’un a acheté reste pour ses acheteurs, sauf si vous, ou une autre personne reconnaissable dessus, nous demandez de la retirer.
- Ce que vous avez acheté, et ce que vous avez accepté à ce moment-là : 10 ans, comme la loi française le demande pour la comptabilité, même si vous supprimez votre compte.
- Journaux techniques : 14 jours.
- Sauvegardes : environ 30 jours ; ensuite, les données supprimées en disparaissent aussi.

## Cookies

Nous n’utilisons que ce dont le site a besoin, c’est pourquoi il n’y a pas de bandeau : un cookie qui vous garde connecté, un autre qui retient pendant une heure que vous avez accepté les Conditions, et des réglages comme le mode clair ou sombre gardés dans votre navigateur.

## Vos droits

Vous pouvez nous demander de voir vos données, de les corriger, de les supprimer, d’en limiter l’usage ou de vous y opposer, ou d’en recevoir une copie à emporter ailleurs. Écrivez à sen0mar@outlook.com : nous répondons en un mois au plus.

Si notre réponse ne vous convient pas, vous pouvez vous adresser à la CNIL (cnil.fr) ou à l’autorité de protection des données de votre pays.$text$);
