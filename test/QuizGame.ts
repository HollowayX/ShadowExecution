import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { expect } from "chai";
import { ethers, fhevm } from "hardhat";
import { FhevmType } from "@fhevm/hardhat-plugin";
import { QuizGame, QuizGame__factory } from "../types";

type Signers = {
  deployer: HardhatEthersSigner;
  alice: HardhatEthersSigner;
  bob: HardhatEthersSigner;
};

async function deployFixture() {
  const factory = (await ethers.getContractFactory("QuizGame")) as QuizGame__factory;
  const quizGameContract = (await factory.deploy()) as QuizGame;
  const quizGameContractAddress = await quizGameContract.getAddress();

  return { quizGameContract, quizGameContractAddress };
}

async function encryptAnswers(
  contractAddress: string,
  sender: HardhatEthersSigner,
  answers: [number, number, number, number],
) {
  const buffer = fhevm.createEncryptedInput(contractAddress, sender.address);
  buffer.add8(answers[0]);
  buffer.add8(answers[1]);
  buffer.add8(answers[2]);
  buffer.add8(answers[3]);
  return buffer.encrypt();
}

function asBytes32String(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "bigint") {
    return ethers.toBeHex(value, 32);
  }
  if (typeof value === "number") {
    return ethers.toBeHex(value, 32);
  }
  throw new Error("Unexpected handle type");
}

describe("QuizGame", function () {
  let signers: Signers;
  let quizGameContract: QuizGame;
  let quizGameContractAddress: string;

  before(async function () {
    const ethSigners: HardhatEthersSigner[] = await ethers.getSigners();
    signers = { deployer: ethSigners[0], alice: ethSigners[1], bob: ethSigners[2] };
  });

  beforeEach(async function () {
    if (!fhevm.isMock) {
      console.warn("This test suite runs only on the local FHEVM mock network");
      this.skip();
    }

    ({ quizGameContract, quizGameContractAddress } = await deployFixture());
  });

  it("lets a player join and initializes encrypted state", async function () {
    await quizGameContract.connect(signers.alice).joinGame();

    const status = await quizGameContract.getPlayerStatus(signers.alice.address);
    expect(status[0]).to.eq(true);

    const encryptedScore = asBytes32String(await quizGameContract.getEncryptedScore(signers.alice.address));
    const clearScore = await fhevm.userDecryptEuint(
      FhevmType.euint64,
      encryptedScore,
      quizGameContractAddress,
      signers.alice,
    );
    expect(clearScore).to.eq(0n);

    const rawSolved = await quizGameContract.getSolvedFlag(signers.alice.address);
    const solvedFlag = asBytes32String(rawSolved);
    const clearSolved = await fhevm.userDecryptEbool(solvedFlag, quizGameContractAddress, signers.alice);
    expect(clearSolved).to.eq(false);
  });

  it("awards 100 points for the correct sequence only once", async function () {
    await quizGameContract.connect(signers.alice).joinGame();

    const encryptedCorrect = await encryptAnswers(quizGameContractAddress, signers.alice, [3, 2, 1, 1]);
    await quizGameContract
      .connect(signers.alice)
      .submitAnswers(
        encryptedCorrect.handles[0],
        encryptedCorrect.handles[1],
        encryptedCorrect.handles[2],
        encryptedCorrect.handles[3],
        encryptedCorrect.inputProof,
      );

    let encryptedScore = asBytes32String(await quizGameContract.getEncryptedScore(signers.alice.address));
    const decryptedScore = await fhevm.userDecryptEuint(
      FhevmType.euint64,
      encryptedScore,
      quizGameContractAddress,
      signers.alice,
    );
    expect(decryptedScore).to.eq(100n);

    // Resubmit correct answers should not grant extra points
    const encryptedSecond = await encryptAnswers(quizGameContractAddress, signers.alice, [3, 2, 1, 1]);
    await quizGameContract
      .connect(signers.alice)
      .submitAnswers(
        encryptedSecond.handles[0],
        encryptedSecond.handles[1],
        encryptedSecond.handles[2],
        encryptedSecond.handles[3],
        encryptedSecond.inputProof,
      );

    encryptedScore = asBytes32String(await quizGameContract.getEncryptedScore(signers.alice.address));
    const decryptedScoreAfterSecond = await fhevm.userDecryptEuint(
      FhevmType.euint64,
      encryptedScore,
      quizGameContractAddress,
      signers.alice,
    );
    expect(decryptedScoreAfterSecond).to.eq(100n);

    const solvedFlag = asBytes32String(await quizGameContract.getSolvedFlag(signers.alice.address));
    const solvedValue = await fhevm.userDecryptEbool(solvedFlag, quizGameContractAddress, signers.alice);
    expect(solvedValue).to.eq(true);
  });

  it("keeps score at zero for wrong submissions", async function () {
    await quizGameContract.connect(signers.bob).joinGame();

    const wrongAnswers = await encryptAnswers(quizGameContractAddress, signers.bob, [1, 1, 1, 1]);
    await quizGameContract
      .connect(signers.bob)
      .submitAnswers(
        wrongAnswers.handles[0],
        wrongAnswers.handles[1],
        wrongAnswers.handles[2],
        wrongAnswers.handles[3],
        wrongAnswers.inputProof,
      );

    const encryptedScore = asBytes32String(await quizGameContract.getEncryptedScore(signers.bob.address));
    const decryptedScore = await fhevm.userDecryptEuint(
      FhevmType.euint64,
      encryptedScore,
      quizGameContractAddress,
      signers.bob,
    );
    expect(decryptedScore).to.eq(0n);

    const solvedFlag = asBytes32String(await quizGameContract.getSolvedFlag(signers.bob.address));
    const solvedValue = await fhevm.userDecryptEbool(solvedFlag, quizGameContractAddress, signers.bob);
    expect(solvedValue).to.eq(false);
  });
});
