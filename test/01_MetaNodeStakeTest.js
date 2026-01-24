const { ethers, deployments, upgrades, parseEther } = require("hardhat")
const { expect } = require("chai")

describe("stake test", async function () {
    let admin, user1, user2, user3
    let erc20Contract, stakeProxyContract

    const metaNodePerBlock = 100n
    const blockHight = 10000
    const provider = ethers.provider
    // 解除质押的锁定区块数
    const unstakeLockedBlocks = 10
    const zeroAddress = "0x0000000000000000000000000000000000000000"
    it("deploy", async function () {
        // 部署 ERC20 合约
        [a0, admin, user1, user2, user3] = await ethers.getSigners()
        const erc20 = await ethers.getContractFactory("MetaNodeToken")
        erc20Contract = await erc20.connect(admin).deploy()
        await erc20Contract.waitForDeployment()
        const erc20ddress = await erc20Contract.getAddress()
        console.log("erc20ddress::", erc20ddress)
        expect(erc20ddress).to.length.gt(0)
        // 当前区块高度
        const blockNumber = await provider.getBlockNumber()
        console.log("当前区块高度::", blockNumber)
        // 部署 MetaNodeStake 合约
        const MetaNodeStake = await ethers.getContractFactory("MetaNodeStake")
        stakeProxyContract = await upgrades.deployProxy(MetaNodeStake.connect(admin), [erc20ddress, blockNumber, blockNumber + blockHight, metaNodePerBlock], { kind: "uups" })
        await stakeProxyContract.waitForDeployment()
        const stakeProxyAddress = await stakeProxyContract.getAddress()
        console.log("stakeProxyAddress::", stakeProxyAddress)
        expect(stakeProxyAddress).to.length.gt(0)
        // 部署后新增 eth 质押池
        const poolLength1 = await stakeProxyContract.poolLength()
        console.log("poolLength-before::", poolLength1)
        
        await stakeProxyContract.connect(admin).addPool(zeroAddress, 5, 1E15, unstakeLockedBlocks, false)
        const poolLength = await stakeProxyContract.poolLength()
        console.log("poolLength::", poolLength)
        expect(poolLength).to.length.gt(0)

    })
    // 设置erc20代b地址
    it("setMetaNode", async () => {
        const erc20 = await ethers.getContractFactory("MetaNodeToken")
        erc20Contract = await erc20.connect(admin).deploy()
        await erc20Contract.waitForDeployment()
        const erc20ddress = await erc20Contract.getAddress()

        await stakeProxyContract.connect(admin).setMetaNode(erc20ddress)
        const newERC20 = await stakeProxyContract.MetaNode()
        expect(newERC20).to.eq(erc20ddress)
    })
    // 暂停提取代币
    it("pauseWithdraw", async () => {
        await stakeProxyContract.connect(admin).pauseWithdraw()
        const res = await stakeProxyContract.withdrawPaused()
        expect(res).to.true
    })
    // 恢复提取代币
    it("unpauseWithdraw", async () => {
        await stakeProxyContract.connect(admin).unpauseWithdraw()
        const res = await stakeProxyContract.withdrawPaused()
        expect(res).to.false
    })
    
    // 暂停领取奖励
    it("pauseClaim", async () => {
        await stakeProxyContract.connect(admin).pauseClaim()
        const res = await stakeProxyContract.claimPaused()
        expect(res).to.true
    })
    // 恢复领取奖励
    it("unpauseClaim", async () => {
        await stakeProxyContract.connect(admin).unpauseClaim()
        const res = await stakeProxyContract.claimPaused()
        expect(res).to.false
    })
    //
    it("setStartBlock", async () => {
        // 当前区块高度
        const blockNumber = await provider.getBlockNumber()
        const startBlock = blockNumber
        await stakeProxyContract.connect(admin).setStartBlock(startBlock)
        const res = await stakeProxyContract.startBlock()
        expect(res).to.eq(startBlock)
    })
    //设置质押结束块高度
    it("setEndBlock", async () => {
        const startBlock = await stakeProxyContract.startBlock()
        const endBlock = startBlock + 100n
        await stakeProxyContract.connect(admin).setEndBlock(endBlock)
        const res = await stakeProxyContract.endBlock()
        expect(res).to.eq(endBlock)
    })
    //增加erc20质押池
    it("addPool", async () => {
        const tokenAddress = await erc20Contract.getAddress()
        // 质押池的权重，影响奖励分配
        const poolWeight = 10
        // 最小质押金额 
        const minDepositAmount = BigInt(1E18)
        const withUpdate = false
        await stakeProxyContract.connect(admin).addPool(tokenAddress, poolWeight, minDepositAmount, unstakeLockedBlocks, withUpdate)
        const poolLength = await stakeProxyContract.poolLength()
        console.log("poolLength::", poolLength)
        expect(poolLength).to.length.gt(1)
    })
    //更新质押池收益
    it("updatePool", async () => {
        await stakeProxyContract.connect(admin).updatePool(0, 1E15, 10)
        await stakeProxyContract.connect(admin).setPoolWeight(0, 20, true)
    })
    // 获取质押池收益信息
    it("getMultiplier", async () => {
        // 当前区块高度
        const fromBlock = await stakeProxyContract.startBlock()
        const toBlock = fromBlock + 10n
        const mul = await stakeProxyContract.getMultiplier(fromBlock, toBlock)
        expect(mul).to.eq(metaNodePerBlock * (toBlock - fromBlock))
    })
    // 质押ETH
    it("deposit", async () => {
        // user1 deposit 10ETH, user2 deposit 20ETH
        await stakeProxyContract.connect(user1).depositETH({ value: ethers.parseEther("10") })
        await stakeProxyContract.connect(user2).depositETH({ value: ethers.parseEther("20") })

        // user3 deposit 200USD
        await erc20Contract.connect(admin).transfer(user3.address, ethers.parseEther("1000"))
        const proxyAddress = await stakeProxyContract.getAddress()
        await erc20Contract.connect(user3).approve(proxyAddress, ethers.parseEther("200"))
        await stakeProxyContract.connect(user3).deposit(1, ethers.parseEther("200"))

        const user1Stake = await stakeProxyContract.stakingBalance(0, user1.address)
        const user2Stake = await stakeProxyContract.stakingBalance(0, user2.address)
        const user3Stake = await stakeProxyContract.stakingBalance(1, user3.address)
        expect(user1Stake).to.eq(BigInt(10E18))
        expect(user2Stake).to.eq(BigInt(20E18))
        expect(user3Stake).to.eq(BigInt(200E18))
    })

    // 取消质押的代笔
    it("unstake", async () => {
        await stakeProxyContract.connect(user1).unstake(0, ethers.parseEther("2"))
        await stakeProxyContract.connect(user2).unstake(0, ethers.parseEther("2"))
        await stakeProxyContract.connect(user3).unstake(1, ethers.parseEther("10"))

        const user1Stake = await stakeProxyContract.stakingBalance(0, user1.address)
        const user2Stake = await stakeProxyContract.stakingBalance(0, user2.address)
        const user3Stake = await stakeProxyContract.stakingBalance(1, user3.address)
        expect(user1Stake).to.eq(BigInt(8E18))
        expect(user2Stake).to.eq(BigInt(18E18))
        expect(user3Stake).to.eq(BigInt(190E18))

        await stakeProxyContract.massUpdatePools()
    })
    // 领取奖励
    it("withdraw", async () => {

        console.log(user1.address)

        const user1BalanceBefore = await provider.getBalance(user1.address)
        const user2BalanceBefore = await provider.getBalance(user2.address)
        const user3BalanceBefore = await erc20Contract.balanceOf(user3.address)

        // 跳过锁定区块提现 
        // 挖出新的区块
        for (let i = 0; i < unstakeLockedBlocks; i++) {
            await provider.send("evm_mine", []);
        }

        const u1withdraw = await stakeProxyContract.connect(user1)
        const tx = await u1withdraw.withdraw(0)
        const recepipt = tx.wait()
        const u2withdraw = await stakeProxyContract.connect(user2).withdraw(0)
        const u3withdraw = await stakeProxyContract.connect(user3).withdraw(1)
        console.log("u1withdraw recepipt::", recepipt)
        console.log("u1address::", user1.address)
        
        const user1BalanceAfter = await provider.getBalance(user1.address)
        const user2BalanceAfter = await provider.getBalance(user2.address)
        const user3BalanceAfter = await erc20Contract.balanceOf(user3.address)
        console.log("user1BalanceAfter::", user1BalanceAfter)
        console.log("user2BalanceAfter::", user2BalanceAfter)
        console.log("user3BalanceAfter::", user3BalanceAfter)

        // eth 余额比较,有 gas, 不完全等于
        expect(user1BalanceAfter - user1BalanceBefore).to.lt(BigInt(2E18)).gt(BigInt(1.9E18))
        expect(user2BalanceAfter - user2BalanceBefore).to.lt(BigInt(2E18)).gt(BigInt(1.9E18))
        expect(user3BalanceAfter - user3BalanceBefore).to.eq(BigInt(10E18))
    })
})

