import { commonComponents, inputComponents } from "/main.js";
inputComponents();
commonComponents();

//
// let COLOR = "wheat"
const stylesheet = new CSSStyleSheet();
const candidates = Array.from(document.querySelectorAll("button[data-toggle]"));

candidates.forEach((button) => {
  button.addEventListener("click", () => {
    // Remove 'active' class from all buttons
    candidates.forEach((btn) => btn.classList.remove("active"));

    const formOne = button.parentNode.nextElementSibling;
    const formTwo = button.parentNode.nextElementSibling.nextElementSibling;

    // Switch form visibility based on button clicked
    if (button.textContent.toLowerCase() === "registrar") {
      formOne.classList.add("hidden");
      formTwo.classList.remove("hidden");
    } else {
      formTwo.classList.add("hidden");
      formOne.classList.remove("hidden");
    }

    document.adoptedStyleSheets = [...document.adoptedStyleSheets, stylesheet];

    // Add 'active' class to the clicked button
    button.classList.add("active");
  });
});

// const Pass = document.getElementById("password1");
// Pass.addEventListener("input", () =>
//   stylesheet.replaceSync(`
//
//         .container--form__index div button {
//           border-color: var(--secondary-light);
//         }
//
//         .form__index {
//           border-color: var(--secondary-light);
//           color: var(--secondary-tint);
//         }
//
//         .form__index label {
//           color: var(--secondary-tint);
//         }
//         .form__index input {
//           color: var(--primary-tint);
//           &:focus {
//             border-bottom: var(--secondary-light) 2px groove;
//           }
//         }
// `),
// );

const SHOWPASSWORD = document.querySelectorAll("[data-show]");

function showButton(event) {
  const el = event.currentTarget; // Get the button that was clicked
  const inputQuery = el.getAttribute("data-show");
  const inputField = document.getElementById(inputQuery);

  if (inputField.type === "password") {
    inputField.type = "text";
    el.textContent = "😎"; // Update the clicked button's text
  } else if (inputField.type === "text") {
    inputField.type = "password";
    el.textContent = "🕶"; // Update the clicked button's text
  }
}

SHOWPASSWORD.forEach((el) => el.addEventListener("click", showButton));
