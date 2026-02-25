// Simplified test to verify Outlet replacement works
const testLayout = `<html><head></head><body><Outlet /></body></html>`;
const testPage = `<div><h1>Test</h1></div>`;
const placeholder = `__OUTLET__`;
const replaced = testLayout.replace(/<Outlet\s*\/?>/gi, placeholder);
console.log("Replaced:", replaced);
const final = replaced.split(placeholder).join(testPage);
console.log("Final:", final);
