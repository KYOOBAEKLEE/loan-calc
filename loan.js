// 대출 이자 계산 — 확인일 2026-12-06
// 월 이자 = 남은 원금 × 연 금리 ÷ 12, 원 미만 버림(가정: 실제 은행은 일수 계산·끝수 처리가 다를 수 있음)
// 원리금균등 월 상환액 = P·i·(1+i)^m ÷ ((1+i)^m − 1), 원 단위 반올림, 마지막 달에 남은 원금을 모두 갚는다
// method: 'annuity'(원리금균등) | 'equal'(원금균등) | 'bullet'(만기일시)
// amount: 대출 원금, rate: 연 금리(%), months: 전체 기간(개월, 거치 포함), grace: 거치 개월(이자만 냄)
function loanSchedule(method, amount, rate, months, grace) {
  var i = rate / 100 / 12, bal = amount, rows = [];
  grace = method === 'bullet' ? 0 : Math.min(grace || 0, months - 1);
  var m = months - grace, pay = 0, part = Math.floor(amount / m);
  if (method === 'annuity') pay = i === 0 ? Math.ceil(amount / m) : Math.round(amount * i * Math.pow(1 + i, m) / (Math.pow(1 + i, m) - 1));
  for (var k = 1; k <= months; k++) {
    var int = Math.floor(bal * i + 1e-6), prin;
    if (method === 'bullet') prin = k === months ? bal : 0;
    else if (k <= grace) prin = 0;
    else if (k === months) prin = bal;
    else prin = method === 'annuity' ? Math.min(bal, pay - int) : part;
    bal -= prin;
    rows.push({ n: k, principal: prin, interest: int, payment: prin + int, balance: bal });
  }
  return rows;
}

function loanSummary(method, amount, rate, months, grace) {
  var rows = loanSchedule(method, amount, rate, months, grace), interest = 0;
  rows.forEach(function (r) { interest += r.interest; });
  var g = method === 'bullet' ? 0 : Math.min(grace || 0, months - 1);
  return { rows: rows, interest: interest, total: amount + interest, first: rows[0].payment, afterGrace: rows[g].payment, max: Math.max.apply(null, rows.map(function (r) { return r.payment; })) };
}

if (typeof module !== 'undefined') module.exports = { loanSchedule: loanSchedule, loanSummary: loanSummary };

// 검증: node loan.js
if (typeof require !== 'undefined' && require.main === module) {
  var a = require('assert');
  // 1억·연 5%·30년 원리금균등: 월 536,822원(공식값 536,821.6), 총이자 ≈ 536,821.6×360 − 1억 = 93,255,784
  var s = loanSummary('annuity', 1e8, 5, 360, 0);
  a.strictEqual(s.first, 536822);
  a.ok(Math.abs(s.interest - 93255784) < 1000, String(s.interest)); // 원 미만 버림·반올림 누적 오차
  // 원금균등: 총이자 = 원금 × i × (n+1)/2 = 75,208,333 (원 미만 버림 오차 360원 이내)
  s = loanSummary('equal', 1e8, 5, 360, 0);
  a.strictEqual(s.first, 277777 + 416666);
  a.ok(Math.abs(s.interest - 75208333) <= 360, String(s.interest));
  // 만기일시: 매달 416,666원(416,666.67 버림) × 360, 마지막 달 원금 1억
  s = loanSummary('bullet', 1e8, 5, 360, 0);
  a.strictEqual(s.interest, 416666 * 360); a.strictEqual(s.rows[359].principal, 1e8);
  // 1,000만원·연 5%·12개월 원리금균등: 856,075원 (10,000,000×0.0041667×1.0511619/0.0511619)
  a.strictEqual(loanSummary('annuity', 1e7, 5, 12, 0).first, 856075);
  // 모든 방식: 원금 합 = 대출금, 잔액 0, 총이자 순서 원금균등 < 원리금균등 < 만기일시
  ['annuity', 'equal', 'bullet'].forEach(function (mt) {
    var rows = loanSchedule(mt, 30000000, 4.2, 60, mt === 'bullet' ? 0 : 12), p = 0;
    rows.forEach(function (r) { p += r.principal; a.ok(r.principal >= 0); });
    a.strictEqual(p, 30000000); a.strictEqual(rows[59].balance, 0);
  });
  var I = function (mt) { return loanSummary(mt, 3e8, 4, 360, 0).interest; };
  a.ok(I('equal') < I('annuity') && I('annuity') < I('bullet'));
  // 거치 12개월: 그동안 이자만(1억×5%/12 = 416,666), 이후 348개월 원리금균등
  s = loanSummary('annuity', 1e8, 5, 360, 12);
  a.strictEqual(s.rows[11].principal, 0); a.strictEqual(s.rows[11].interest, 416666);
  a.ok(s.afterGrace > 536822 && s.interest > 93255784);
  // 금리 0%: 이자 0, 원금 균등 분할
  a.strictEqual(loanSummary('annuity', 1200000, 0, 12, 0).interest, 0);
  console.log('ok 대출 이자 검증 통과');
}
