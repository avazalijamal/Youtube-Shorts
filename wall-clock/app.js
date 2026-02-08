const snDiv = document.getElementById("sn");
const dqDiv = document.getElementById("dq");
const eqDiv = document.getElementById("eq");

setInterval(asSaat, 1000);

function asSaat() {
  let date = new Date();
  let sn = date.getSeconds() / 60;
  let dq = date.getMinutes() / 60;
  let eq = date.getHours() / 12;

  snDiv.style.transform = "rotate(" + sn * 360 + "deg)";
  dqDiv.style.transform = "rotate(" + dq * 360 + "deg)";
  eqDiv.style.transform = "rotate(" + eq * 360 + "deg)";
}
