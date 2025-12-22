import { FhevmType } from "@fhevm/hardhat-plugin";
import { task } from "hardhat/config";
import type { TaskArguments } from "hardhat/types";

task("task:quiz-address", "Prints the QuizGame address").setAction(async function (_taskArguments: TaskArguments, hre) {
  const { deployments } = hre;

  const quizGame = await deployments.get("QuizGame");

  console.log("QuizGame address is " + quizGame.address);
});

task("task:quiz-join", "Join the quiz game")
  .addOptionalParam("address", "Optionally specify the QuizGame contract address")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments } = hre;

    const quizDeployment = taskArguments.address ? { address: taskArguments.address } : await deployments.get("QuizGame");
    const [signer] = await ethers.getSigners();
    const quizGame = await ethers.getContractAt("QuizGame", quizDeployment.address);

    console.log(`Joining quiz at ${quizDeployment.address}...`);
    const tx = await quizGame.connect(signer).joinGame();
    const receipt = await tx.wait();
    console.log(`joinGame tx:${tx.hash} status=${receipt?.status}`);
  });

task("task:quiz-submit", "Submit four encrypted answers to the quiz")
  .addParam("a1", "Answer for question 1")
  .addParam("a2", "Answer for question 2")
  .addParam("a3", "Answer for question 3")
  .addParam("a4", "Answer for question 4")
  .addOptionalParam("address", "Optionally specify the QuizGame contract address")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments, fhevm } = hre;

    await fhevm.initializeCLIApi();

    const quizDeployment = taskArguments.address ? { address: taskArguments.address } : await deployments.get("QuizGame");
    const [signer] = await ethers.getSigners();
    const quizGame = await ethers.getContractAt("QuizGame", quizDeployment.address);

    const answers = [taskArguments.a1, taskArguments.a2, taskArguments.a3, taskArguments.a4].map((value: string) => {
      const parsed = parseInt(value, 10);
      if (!Number.isInteger(parsed)) {
        throw new Error(`Answer ${value} is not a valid integer`);
      }
      return parsed;
    });

    const encryptedInput = await fhevm
      .createEncryptedInput(quizDeployment.address, signer.address)
      .add8(answers[0])
      .add8(answers[1])
      .add8(answers[2])
      .add8(answers[3])
      .encrypt();

    console.log(
      `Submitting answers [${answers.join(", ")}] to ${quizDeployment.address} with proof ${encryptedInput.inputProof}`,
    );
    const tx = await quizGame
      .connect(signer)
      .submitAnswers(
        encryptedInput.handles[0],
        encryptedInput.handles[1],
        encryptedInput.handles[2],
        encryptedInput.handles[3],
        encryptedInput.inputProof,
      );
    const receipt = await tx.wait();
    console.log(`submitAnswers tx:${tx.hash} status=${receipt?.status}`);
  });

task("task:quiz-score", "Decrypt the caller's encrypted score")
  .addOptionalParam("address", "Optionally specify the QuizGame contract address")
  .addOptionalParam("player", "Player address to read")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments, fhevm } = hre;

    await fhevm.initializeCLIApi();

    const quizDeployment = taskArguments.address ? { address: taskArguments.address } : await deployments.get("QuizGame");
    const [defaultSigner] = await ethers.getSigners();
    const targetAddress = (taskArguments.player as string | undefined) ?? defaultSigner.address;

    const quizGame = await ethers.getContractAt("QuizGame", quizDeployment.address);
    const encryptedScore = await quizGame.getEncryptedScore(targetAddress);

    const signerForDecryption =
      targetAddress.toLowerCase() === defaultSigner.address.toLowerCase()
        ? defaultSigner
        : await ethers.getSigner(targetAddress);

    if (encryptedScore === ethers.ZeroHash) {
      console.log(`Encrypted score for ${targetAddress}: ${encryptedScore} (treat as 0)`);
      return;
    }

    const clearScore = await fhevm.userDecryptEuint(
      FhevmType.euint64,
      encryptedScore,
      quizDeployment.address,
      signerForDecryption,
    );
    console.log(`Encrypted score for ${targetAddress}: ${encryptedScore}`);
    console.log(`Clear score    : ${clearScore}`);
  });
