/*
 * Ochrana záložky „Osobní“ heslem (stejně jako v původní verzi stránek).
 * Heslo se mění na jednom místě – v proměnné SPRAVNE_HESLO.
 */
var SPRAVNE_HESLO = "ZINEDINEZIDAN";
var OSOBNI_STRANKA = "krystof_hanc_web_osobni_povoleno.html";

function osobniOdemceno() {
    try { return sessionStorage.getItem("osobniOK") === "1"; } catch (e) { return false; }
}

function osobniOdemknout() {
    try { sessionStorage.setItem("osobniOK", "1"); } catch (e) { /* nevadí */ }
}

// Volá se z odkazu „Osobní“ v menu
function checkPassword() {
    if (osobniOdemceno()) {
        window.location.href = OSOBNI_STRANKA;
        return false;
    }
    var password = prompt("Zadejte heslo pro přístup:");
    if (password === null) return false;              // zrušeno
    if (password.trim() === SPRAVNE_HESLO) {
        osobniOdemknout();
        window.location.href = OSOBNI_STRANKA;
    } else {
        alert("Nesprávné heslo. Přístup zamítnut.");
    }
    return false;
}

// Volá se na samotné osobní stránce – kdo přijde přímým odkazem, musí zadat heslo
function requirePassword() {
    if (osobniOdemceno()) return;
    var password = prompt("Zadejte heslo pro přístup:");
    if (password !== null && password.trim() === SPRAVNE_HESLO) {
        osobniOdemknout();
        return;
    }
    if (password !== null) alert("Nesprávné heslo. Přístup zamítnut.");
    window.location.replace("index.html");
}
