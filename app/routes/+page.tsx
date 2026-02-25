"use helix";

import { signal } from "@helix/runtime";

// Multiple signals demonstrating different state types
const count = signal(0);
const name = signal("Helix");
const items = signal<string[]>([]);
const isDarkMode = signal(false);
const showAdvanced = signal(false);
const selectedTab = signal("list");

// Counter handlers
function increment() {
  count.update((x) => x + 1);
}

function decrement() {
  count.update((x) => x - 1);
}

function reset() {
  count.set(0);
}

// List handlers
function addItem() {
  const newItem = `Item ${items().length + 1}`;
  items.set([...items(), newItem]);
}

function removeItem(index: number) {
  items.set(items().filter((_, i) => i !== index));
}

function clearItems() {
  items.set([]);
}

// Theme handler
function toggleDarkMode() {
  isDarkMode.set(!isDarkMode());
}

// UI handlers
function toggleAdvanced() {
  showAdvanced.set(!showAdvanced());
}

function setTabCounter() {
  selectedTab.set("counter");
}

function setTabList() {
  selectedTab.set("list");
}

function setTabAdvanced() {
  selectedTab.set("advanced");
}

export default function Page() {
  return (
    <div style={{ padding: "2rem", maxWidth: "1200px", margin: "0 auto", backgroundColor: isDarkMode() ? "#1a1a1a" : "#ffffff", color: isDarkMode() ? "#e0e0e0" : "#333", minHeight: "100vh" }}>
      <header style={{ marginBottom: "2rem", borderBottom: isDarkMode() ? "1px solid #444" : "1px solid #ddd", paddingBottom: "1rem" }}>
        <h1 style={{ margin: 0, fontSize: "2.5rem" }}>Welcome to {name()}</h1>
        <p style={{ margin: "0.5rem 0 0 0", opacity: 0.8 }}>A comprehensive showcase of Helix Platform features</p>
        <button onClick={toggleDarkMode} style={{ background: "#0070f3", color: "white", border: "none", padding: "0.5rem 1rem", borderRadius: "4px", cursor: "pointer", marginTop: "1rem" }}>
          {isDarkMode() ? "☀️ Light Mode" : "🌙 Dark Mode"}
        </button>
      </header>

      {/* Tab Navigation */}
      <div style={{ marginBottom: "2rem", borderBottom: isDarkMode() ? "1px solid #444" : "1px solid #ddd", paddingBottom: "1rem" }}>
        <button
          onClick={setTabCounter}
          style={{ background: selectedTab() === "counter" ? "#0070f3" : "transparent", color: selectedTab() === "counter" ? "white" : (isDarkMode() ? "#e0e0e0" : "#333"), border: isDarkMode() ? "1px solid #444" : "1px solid #ddd", padding: "0.5rem 1rem", borderRadius: "4px", cursor: "pointer", marginRight: "0.5rem" }}
        >
          Counter
        </button>
        <button
          onClick={setTabList}
          style={{ background: selectedTab() === "list" ? "#0070f3" : "transparent", color: selectedTab() === "list" ? "white" : (isDarkMode() ? "#e0e0e0" : "#333"), border: isDarkMode() ? "1px solid #444" : "1px solid #ddd", padding: "0.5rem 1rem", borderRadius: "4px", cursor: "pointer", marginRight: "0.5rem" }}
        >
          List Management
        </button>
        <button
          onClick={setTabAdvanced}
          style={{ background: selectedTab() === "advanced" ? "#0070f3" : "transparent", color: selectedTab() === "advanced" ? "white" : (isDarkMode() ? "#e0e0e0" : "#333"), border: isDarkMode() ? "1px solid #444" : "1px solid #ddd", padding: "0.5rem 1rem", borderRadius: "4px", cursor: "pointer" }}
        >
          Advanced
        </button>
      </div>

      {/* Counter Section */}
      <p>Selected Tab: {selectedTab()}</p>
      {selectedTab() === "list"} <p>List 1234</p>
      {selectedTab() === "advanced" ? <p>Advanced</p> : <p>Not Advanced</p>}
      {selectedTab() === "advanced" && <p>Advanced</p>}
      {selectedTab() === "counter" && <p>Counter</p>}


      {
        selectedTab() === "counter" && (
          <section style={{ backgroundColor: isDarkMode() ? "#2a2a2a" : "#f9f9f9", border: isDarkMode() ? "1px solid #444" : "1px solid #ddd", borderRadius: "8px", padding: "1.5rem", marginBottom: "1.5rem" }}>
            <h2 style={{ marginTop: 0 }}>Counter with Signals</h2>
            <p style={{ fontSize: "1.2rem", marginBottom: "1rem" }}>
              Current Count: <strong style={{ fontSize: "1.5rem", color: "#0070f3" }}>{count()}</strong>
            </p>
            <div>
              <button onClick={increment} style={{ background: "#0070f3", color: "white", border: "none", padding: "0.5rem 1rem", borderRadius: "4px", cursor: "pointer", marginRight: "0.5rem", marginBottom: "0.5rem" }}>➕ Increment</button>
              <button onClick={decrement} style={{ background: "#0070f3", color: "white", border: "none", padding: "0.5rem 1rem", borderRadius: "4px", cursor: "pointer", marginRight: "0.5rem", marginBottom: "0.5rem" }}>➖ Decrement</button>
              <button onClick={reset} style={{ background: "#dc3545", color: "white", border: "none", padding: "0.5rem 1rem", borderRadius: "4px", cursor: "pointer", marginBottom: "0.5rem" }}>🔄 Reset</button>
            </div>
            {count() > 10 && (
              <div style={{ marginTop: "1rem", padding: "1rem", backgroundColor: isDarkMode() ? "#1a4d1a" : "#d4edda", border: isDarkMode() ? "1px solid #2d5a2d" : "1px solid #c3e6cb", borderRadius: "4px" }}>
                <p style={{ margin: 0 }}>🎉 Count is greater than 10!</p>
              </div>
            )}
            {count() < 0 && (
              <div style={{ marginTop: "1rem", padding: "1rem", backgroundColor: isDarkMode() ? "#4d1a1a" : "#f8d7da", border: isDarkMode() ? "1px solid #5a2d2d" : "1px solid #f5c6cb", borderRadius: "4px" }}>
                <p style={{ margin: 0 }}>⚠️ Count is negative!</p>
              </div>
            )}
          </section>
        )
      }

      {/* List Section */}
      {
        selectedTab() === "list" && (
          <section style={{ backgroundColor: isDarkMode() ? "#2a2a2a" : "#f9f9f9", border: isDarkMode() ? "1px solid #444" : "1px solid #ddd", borderRadius: "8px", padding: "1.5rem", marginBottom: "1.5rem" }}>
            <h2 style={{ marginTop: 0 }}>Dynamic List Management</h2>
            <p style={{ marginBottom: "1rem" }}>
              Items in list: <strong>{items().length}</strong>
            </p>
            <div style={{ marginBottom: "1rem" }}>
              <button onClick={addItem} style={{ background: "#0070f3", color: "white", border: "none", padding: "0.5rem 1rem", borderRadius: "4px", cursor: "pointer", marginRight: "0.5rem", marginBottom: "0.5rem" }}>➕ Add Item</button>
              {items().length > 0 && (
                <button onClick={clearItems} style={{ background: "#dc3545", color: "white", border: "none", padding: "0.5rem 1rem", borderRadius: "4px", cursor: "pointer", marginBottom: "0.5rem" }}>🗑️ Clear All</button>
              )}
            </div>
            {items().length > 0 ? (
              <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                {items().map((item, index) => (
                  <li
                    key={index}
                    style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.75rem", marginBottom: "0.5rem", backgroundColor: isDarkMode() ? "#1a1a1a" : "#ffffff", border: isDarkMode() ? "1px solid #444" : "1px solid #ddd", borderRadius: "4px" }}
                  >
                    <span>{item}</span>
                    <button
                      onClick={() => removeItem(index)}
                      style={{ background: "#dc3545", color: "white", border: "none", padding: "0.25rem 0.75rem", borderRadius: "4px", cursor: "pointer", fontSize: "0.9rem" }}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div style={{ padding: "2rem", textAlign: "center", color: isDarkMode() ? "#888" : "#666", border: isDarkMode() ? "1px dashed #444" : "1px dashed #ddd", borderRadius: "4px" }}>
                <p style={{ margin: 0 }}>No items yet. Add some!</p>
              </div>
            )}
          </section>
        )
      }

      {/* Advanced Section */}
      {
        selectedTab() === "advanced" && (
          <section style={{ backgroundColor: isDarkMode() ? "#2a2a2a" : "#f9f9f9", border: isDarkMode() ? "1px solid #444" : "1px solid #ddd", borderRadius: "8px", padding: "1.5rem", marginBottom: "1.5rem" }}>
            <h2 style={{ marginTop: 0 }}>Advanced Features</h2>

            <div style={{ marginBottom: "1.5rem" }}>
              <h3>Conditional Rendering</h3>
              <button onClick={toggleAdvanced} style={{ background: "#0070f3", color: "white", border: "none", padding: "0.5rem 1rem", borderRadius: "4px", cursor: "pointer", marginBottom: "0.5rem" }}>
                {showAdvanced() ? "👁️ Hide" : "👁️‍🗨️ Show"} Advanced Content
              </button>
              {showAdvanced() && (
                <div style={{ marginTop: "1rem", padding: "1rem", border: isDarkMode() ? "1px dashed #555" : "1px dashed #aaa", borderRadius: "4px", backgroundColor: isDarkMode() ? "#1a1a1a" : "#f0f0f0" }}>
                  <p>This content is conditionally rendered based on the showAdvanced signal.</p>
                  <p>It demonstrates how Helix can efficiently update parts of the DOM.</p>
                  <p><strong>Current count:</strong> {count()}</p>
                  <p><strong>Total items:</strong> {items().length}</p>
                </div>
              )}
            </div>

            <div style={{ marginBottom: "1.5rem" }}>
              <h3>Signal Values</h3>
              <div style={{ padding: "1rem", backgroundColor: isDarkMode() ? "#1a1a1a" : "#f0f0f0", borderRadius: "4px", fontFamily: "monospace", fontSize: "0.9rem" }}>
                <div>count: {count()}</div>
                <div>name: "{name()}"</div>
                <div>items.length: {items().length}</div>
                <div>isDarkMode: {isDarkMode() ? "true" : "false"}</div>
                <div>showAdvanced: {showAdvanced() ? "true" : "false"}</div>
                <div>selectedTab: "{selectedTab()}"</div>
              </div>
            </div>

            <div>
              <h3>Interactive Demo</h3>
              <p>Try interacting with the other tabs and watch how these values update in real-time!</p>
            </div>
          </section>
        )
      }

      <footer style={{ marginTop: "3rem", textAlign: "center", color: isDarkMode() ? "#888" : "#666", borderTop: isDarkMode() ? "1px solid #444" : "1px solid #ddd", paddingTop: "2rem" }}>
        <p>&copy; 2024 Helix Platform. All rights reserved.</p>
        <p style={{ fontSize: "0.9rem", marginTop: "0.5rem" }}>
          Built with fine-grained reactivity, resumable SSR, and compiler-first architecture.
        </p>
      </footer>
    </div >
  );
}
