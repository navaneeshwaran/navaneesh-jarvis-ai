const input =
    document.getElementById("messageInput");

const sendButton =
    document.getElementById("sendButton");

const micButton =
    document.getElementById("micButton");

const chat =
    document.getElementById("chat");

const state =
    document.getElementById("state");

const voiceState =
    document.getElementById("voiceState");

const latency =
    document.getElementById("latency");


/* =========================
   CLOCK
========================= */

function updateClock() {

    document.getElementById("clock")
        .textContent =
        new Date().toLocaleTimeString();

}

setInterval(updateClock, 1000);

updateClock();


/* =========================
   CHAT
========================= */

function addMessage(
    speaker,
    text,
    type = ""
) {

    const message =
        document.createElement("div");

    message.className =
        `message ${type}`;

    const speakerElement =
        document.createElement("span");

    speakerElement.className =
        "speaker";

    speakerElement.textContent =
        speaker;

    const textElement =
        document.createElement("span");

    textElement.textContent =
        text;

    message.appendChild(
        speakerElement
    );

    message.appendChild(
        textElement
    );

    chat.appendChild(message);

    chat.scrollTop =
        chat.scrollHeight;

    return textElement;
}


/* =========================
   SPEECH
========================= */

function speak(text) {

    if (!("speechSynthesis" in window)) {
        return;
    }

    speechSynthesis.cancel();

    const utterance =
        new SpeechSynthesisUtterance(text);

    utterance.rate = 1.0;

    utterance.pitch = 0.85;

    utterance.volume = 1;

    utterance.onstart = () => {

        state.textContent =
            "SPEAKING";

    };

    utterance.onend = () => {

        state.textContent =
            "AWAITING COMMAND";

    };

    speechSynthesis.speak(
        utterance
    );
}


/* =========================
   STREAM AI
========================= */

async function askJarvis(message) {

    if (!message.trim()) {
        return;
    }

    addMessage(
        "YOU",
        message,
        "user"
    );

    input.value = "";

    state.textContent =
        "CONNECTING...";

    const start =
        performance.now();

    let assistantText = "";

    let assistantElement = null;

    try {

        const response =
            await fetch(
                "/api/chat",
                {
                    method: "POST",

                    headers: {
                        "Content-Type":
                            "application/json"
                    },

                    body: JSON.stringify({
                        message
                    })
                }
            );

        if (!response.ok) {

            throw new Error(
                "Server error"
            );

        }

        if (!response.body) {

            throw new Error(
                "Streaming unavailable"
            );

        }

        state.textContent =
            "THINKING...";


        /*
         * Create an empty JARVIS
         * message immediately.
         */

        assistantElement =
            addMessage(
                "JARVIS",
                "",
                ""
            );


        const reader =
            response.body.getReader();

        const decoder =
            new TextDecoder();


        let buffer = "";


        while (true) {

            const {
                value,
                done
            } =
                await reader.read();

            if (done) {
                break;
            }


            buffer +=
                decoder.decode(
                    value,
                    {
                        stream: true
                    }
                );


            const events =
                buffer.split("\n\n");

            buffer =
                events.pop();


            for (const event of events) {

                if (!event.startsWith("data:")) {
                    continue;
                }


                const data =
                    event
                        .replace(
                            /^data:\s*/,
                            ""
                        )
                        .trim();


                if (data === "[DONE]") {
                    continue;
                }


                try {

                    const parsed =
                        JSON.parse(data);


                    if (
                        parsed.type ===
                        "text"
                    ) {

                        assistantText +=
                            parsed.text;

                        assistantElement
                            .textContent =
                            assistantText;

                        chat.scrollTop =
                            chat.scrollHeight;

                    }


                    if (
                        parsed.type ===
                        "error"
                    ) {

                        throw new Error(
                            parsed.message
                        );

                    }

                }

                catch (error) {

                    console.warn(
                        "Stream event:",
                        error
                    );

                }

            }

        }


        const elapsed =
            Math.round(
                performance.now() -
                start
            );

        latency.textContent =
            `${elapsed} ms`;


        state.textContent =
            "SPEAKING";


        if (assistantText) {

            speak(
                assistantText
            );

        }

    }

    catch (error) {

        console.error(error);

        state.textContent =
            "CONNECTION ERROR";

        addMessage(
            "JARVIS",
            "I am unable to reach the AI server. Please check that the backend is running and your API key is configured."
        );

    }

}


/* =========================
   SEND BUTTON
========================= */

sendButton.addEventListener(
    "click",
    () => {

        askJarvis(
            input.value.trim()
        );

    }
);


/* =========================
   ENTER
========================= */

input.addEventListener(
    "keydown",
    event => {

        if (event.key === "Enter") {

            askJarvis(
                input.value.trim()
            );

        }

    }
);


/* =========================
   MICROPHONE
========================= */

const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;


let recognition;


if (SpeechRecognition) {

    recognition =
        new SpeechRecognition();

    recognition.continuous =
        false;

    recognition.interimResults =
        true;

    recognition.lang =
        "en-US";


    recognition.onstart = () => {

        document.body
            .classList
            .add("listening");

        state.textContent =
            "LISTENING";

        voiceState.textContent =
            "LISTENING";

        micButton.textContent =
            "🔴";

    };


    recognition.onresult =
        event => {

            let transcript = "";

            for (
                let i =
                    event.resultIndex;

                i <
                    event.results.length;

                i++
            ) {

                transcript +=
                    event.results[i][0]
                        .transcript;

            }

            input.value =
                transcript;

        };


    recognition.onend = () => {

        document.body
            .classList
            .remove("listening");

        voiceState.textContent =
            "STANDBY";

        micButton.textContent =
            "🎙";


        const message =
            input.value.trim();


        if (message) {

            askJarvis(message);

        }

        else {

            state.textContent =
                "AWAITING COMMAND";

        }

    };


    recognition.onerror =
        error => {

            console.error(
                "Microphone:",
                error
            );

            document.body
                .classList
                .remove("listening");

            voiceState.textContent =
                "ERROR";

            state.textContent =
                "VOICE ERROR";

            micButton.textContent =
                "🎙";

        };


    micButton.addEventListener(
        "click",
        () => {

            try {

                recognition.start();

            }

            catch (error) {

                console.log(
                    "Microphone already active."
                );

            }

        }
    );

}
else {

    micButton.disabled =
        true;

    voiceState.textContent =
        "UNSUPPORTED";

}